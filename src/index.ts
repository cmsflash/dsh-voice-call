/**
 * `@dsh-external/dsh-voice-call`: a voice call with one thread.
 *
 * A realtime speech model holds the conversation. It cannot do work: it hands
 * every request to the thread the call was started from, and reports what the
 * thread writes. The Host half owns the provider key, the provider socket and
 * the thread link; the browser half owns the microphone, playback and the
 * call controls.
 * @module @dsh-external/dsh-voice-call
 */

import { readFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Duplex } from 'node:stream'
import type { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import { WebSocketServer } from 'ws'
import { DEFAULT_STYLE, runCall } from './call.ts'
import type { CallRoute } from './call.ts'
import { SOCKET_PATH, WORKLET_PATH } from './protocol.ts'
import { DEFAULT_REQUEST } from './thread.ts'
import type { RequestWording, SessionControl } from './thread.ts'

export { SOCKET_PATH, WORKLET_PATH, SAMPLE_RATE, CLIENT_EVENTS } from './protocol.ts'
export type { CallEvent } from './protocol.ts'
export { DEFAULT_STYLE, realtimeUrl, sessionSetup } from './call.ts'
export { DEFAULT_REQUEST, clip, requestText, toolLine, visibleText } from './thread.ts'
export type { RequestWording } from './thread.ts'

/** Cordis plugin name used by loader diagnostics. */
export const name = 'voice-call'

/** Services this bundle needs from the Host. */
export const inject = ['webServer', 'sessionController', 'credentials']

/** One realtime route. The map key is the provider id the browser may name. */
export interface RouteConfig {
  /** Gateway model name, for example `xai/grok-voice-agent`. */
  model: string
  /** Environment reference holding the key. */
  apiKeyEnv?: string
  /** Literal key, for a deployment that uses no reference. */
  apiKey?: string
  /** Route base including `/v1`. */
  baseURL?: string
  /** Environment reference holding the base. */
  baseURLEnv?: string
  /**
   * Provider session settings, sent as given in the call's setup message:
   * voice, turn detection, speed, language and whatever else the provider's
   * realtime API accepts. `type` and `instructions` are the call's own, and
   * the hand-off tool is added to any `tools` listed here.
   */
  session?: Record<string, unknown>
}

/** Bundle config: the routes and what a call tells the speech model. */
export interface Config {
  /** Route a call uses when the browser names none. */
  provider: string
  providers: Record<string, RouteConfig>
  /** How the voice speaks: tone, length, what to leave out. */
  style: string
  /** The wording around each request sent into the thread. */
  request: RequestWording
  /** How many of the thread's latest messages introduce it to the speech model. */
  recentMessages: number
  /** Longest thread message passed to the speech model in one piece. */
  progressChars: number
  /** A call ends itself after this long. */
  maxCallMinutes: number
}

export const Config: z<Config> = z.object({
  provider: z.string().required(),
  providers: z.dict(z.object({
    model: z.string().required(),
    apiKeyEnv: z.string(),
    apiKey: z.string(),
    baseURL: z.string(),
    baseURLEnv: z.string(),
    session: z.any(),
  })).required(),
  // Defaulted, so a profile row written before these existed keeps loading.
  style: z.string().default(DEFAULT_STYLE),
  request: z.object({
    header: z.string().default(DEFAULT_REQUEST.header),
    footer: z.string().default(DEFAULT_REQUEST.footer),
    includeSpokenWords: z.boolean().default(DEFAULT_REQUEST.includeSpokenWords),
  }).default(DEFAULT_REQUEST),
  recentMessages: z.number().step(1).min(0).required(),
  progressChars: z.number().step(1).min(1).required(),
  maxCallMinutes: z.number().step(1).min(1).required(),
})

interface HostContext extends Context {
  readonly webServer: {
    register(route: {
      kind: 'exact'
      path: string
      handler(req: IncomingMessage, res: ServerResponse): void | Promise<void>
    }): () => void
    registerUpgrade(route: {
      path: string
      auth?: 'required'
      handler(req: IncomingMessage, socket: Duplex, head: Buffer): void | Promise<void>
    }): () => void
  }
  readonly sessionController: SessionControl
  readonly credentials: { resolve(ref: string): Promise<{ value?: string } | undefined> }
}

/**
 * Mount the call socket and the capture worklet route.
 * @param ctx - Host context.
 * @param config - bundle config.
 */
export function apply(ctx: Context, config: Config): void {
  const host = ctx as HostContext
  if (config.providers[config.provider] === undefined) {
    throw new Error(`voice-call: provider "${config.provider}" is not among providers`)
  }

  const secret = async (ref: string | undefined): Promise<string | undefined> =>
    ref === undefined ? undefined : (await host.credentials.resolve(ref))?.value

  // Resolved per call, so a key stored after startup is picked up.
  const resolveRoute = async (id: string): Promise<CallRoute> => {
    const route = config.providers[id]
    if (route === undefined) throw new Error(`unknown provider "${id}"`)
    const apiKey = route.apiKey ?? await secret(route.apiKeyEnv)
    const baseURL = route.baseURL ?? await secret(route.baseURLEnv)
    if (apiKey === undefined || apiKey === '') throw new Error(`provider "${id}" has no key`)
    if (baseURL === undefined || baseURL === '') throw new Error(`provider "${id}" has no base URL`)
    const session = route.session ?? {}
    if (typeof session !== 'object' || session === null || Array.isArray(session)) {
      throw new Error(`provider "${id}" has a session setting that is not an object`)
    }
    return { id, model: route.model, baseURL, apiKey, session }
  }

  const sockets = new WebSocketServer({ noServer: true })

  host.effect(function* () {
    yield () => {
      for (const client of sockets.clients) client.close()
      sockets.close()
    }
    yield host.webServer.register({
      kind: 'exact',
      path: WORKLET_PATH,
      handler: async (_req, res) => {
        const body = await readFile(new URL('./capture-worklet.js', import.meta.url))
        res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-cache' })
        res.end(body)
      },
    })
    yield host.webServer.registerUpgrade({
      path: SOCKET_PATH,
      auth: 'required',
      handler: (req, socket, head) => {
        const query = new URL(req.url ?? '/', 'http://x').searchParams
        const sessionId = query.get('session') ?? ''
        const provider = query.get('provider') ?? config.provider
        sockets.handleUpgrade(req, socket, head, (client) => {
          if (sessionId === '') {
            client.send(JSON.stringify({ type: 'call.error', message: 'No thread was named for the call.' }))
            client.close()
            return
          }
          resolveRoute(provider).then((route) => {
            runCall(client, {
              route,
              sessionId,
              control: host.sessionController,
              style: config.style,
              request: config.request,
              recentMessages: config.recentMessages,
              progressChars: config.progressChars,
              maxCallMs: config.maxCallMinutes * 60_000,
              warn: message => host.logger.warn(message),
            })
          }, (error: unknown) => {
            host.logger.warn(`voice-call: ${String(error)}`)
            client.send(JSON.stringify({ type: 'call.error', message: 'The speech service is not configured.' }))
            client.close()
          })
        })
      },
    })
  }, 'voice-call: socket and worklet routes')
}
