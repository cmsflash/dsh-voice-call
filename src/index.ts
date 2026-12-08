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
import { Call, DEFAULT_STYLE } from './call.ts'
import type { CallRoute } from './call.ts'
import { CALL_GONE_CODE, SOCKET_PATH, WORKLET_PATH } from './protocol.ts'
import { DEFAULT_REQUEST } from './thread.ts'
import type { RequestWording, SessionControl } from './thread.ts'

export { SOCKET_PATH, WORKLET_PATH, SAMPLE_RATE, CLIENT_EVENTS, HANG_UP_CODE, CALL_GONE_CODE } from './protocol.ts'
export type { BrowserEvent, CallEvent } from './protocol.ts'
export { Call, DEFAULT_STYLE, realtimeUrl, sessionSetup } from './call.ts'
export type { CallOptions, CallRoute } from './call.ts'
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
  /** How long a call waits for a browser whose connection dropped, such as a phone that locked. */
  resumeSeconds: number
  /** How often the Host checks that the browser is still there. */
  heartbeatSeconds: number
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
  resumeSeconds: z.number().step(1).min(0).default(120),
  heartbeatSeconds: z.number().step(1).min(1).default(15),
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
  const calls = new Map<string, Call>()

  host.effect(function* () {
    yield () => {
      for (const call of [...calls.values()]) call.end('the plugin stopped')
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
        const resume = query.get('resume')
        sockets.handleUpgrade(req, socket, head, (client) => {
          if (sessionId === '') {
            client.send(JSON.stringify({ type: 'call.error', message: 'No thread was named for the call.' }))
            client.close()
            return
          }
          if (resume !== null) {
            const call = calls.get(resume)
            if (call === undefined || call.sessionId !== sessionId) {
              host.logger.info(`voice-call: a browser tried to resume call ${resume.slice(0, 8)}, which has ended`)
              client.send(JSON.stringify({ type: 'call.error', message: 'The call has ended.' }))
              client.close(CALL_GONE_CODE)
              return
            }
            call.attach(client)
            return
          }
          resolveRoute(provider).then((route) => {
            if (client.readyState !== client.OPEN) return
            const call = new Call({
              route,
              sessionId,
              control: host.sessionController,
              style: config.style,
              request: config.request,
              recentMessages: config.recentMessages,
              progressChars: config.progressChars,
              maxCallMs: config.maxCallMinutes * 60_000,
              resumeMs: config.resumeSeconds * 1000,
              heartbeatMs: config.heartbeatSeconds * 1000,
              log: message => host.logger.info(message),
              warn: message => host.logger.warn(message),
            }, client, ended => { calls.delete(ended.id) })
            calls.set(call.id, call)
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
