/**
 * One call: the browser's socket, the realtime provider's socket, and the
 * thread the call speaks for.
 *
 * Audio and the provider's events pass through. This module adds three things:
 * the session setup that tells the speech model whom it speaks for, the
 * `background_agent` tool that hands work to the thread, and the thread's
 * progress, injected as text the speech model can report from.
 * @module @dsh-external/dsh-voice-call/call
 */

import { WebSocket } from 'ws'
import type { RawData } from 'ws'
import { CLIENT_EVENTS } from './protocol.ts'
import type { CallEvent } from './protocol.ts'
import { clip, followThread, promptThread } from './thread.ts'
import type { RequestWording, SessionControl } from './thread.ts'

/** A resolved realtime route. */
export interface CallRoute {
  readonly id: string
  readonly model: string
  /** Base including `/v1`; `http(s)` becomes `ws(s)`. */
  readonly baseURL: string
  readonly apiKey: string
  /** Provider session settings, passed through in the setup message. */
  readonly session: Record<string, unknown>
}

/** What one call needs from the plugin. */
export interface CallOptions {
  readonly route: CallRoute
  readonly sessionId: string
  readonly control: SessionControl
  /** How the voice speaks. */
  readonly style: string
  /** The wording around each request sent into the thread. */
  readonly request: RequestWording
  readonly recentMessages: number
  readonly progressChars: number
  readonly maxCallMs: number
  readonly warn: (message: string) => void
}

const TOOL = 'background_agent'

/** How the voice speaks, when the deployment configures no `style`. */
export const DEFAULT_STYLE = 'Speak briefly and naturally, one or two sentences at a time. Never read out code, tables, diffs or long paths.'

/** The call's working rules. Fixed, because the hand-off and the progress feed depend on them. */
const RULES = `You cannot do work yourself. For anything that needs files, commands, code, research or the thread's own knowledge, call ${TOOL} with a complete request, say in a few words that you are on it, and report the result when it arrives. If the thread is already working, calling ${TOOL} again steers it.
Lines starting with [BACKEND] are what the thread wrote or is doing. They are not the user speaking. Report from them; do not read them out in full.
Answer directly only for small talk or questions about what was already said on this call.`

const HANDOFF_TOOL = {
  type: 'function',
  name: TOOL,
  description: 'Hand a task, question or new instruction to the thread behind this call.',
  parameters: {
    type: 'object',
    properties: { prompt: { type: 'string', description: 'The complete request for the thread.' } },
    required: ['prompt'],
  },
}

type Json = Record<string, unknown>

function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** `patch` over `base`: objects merge key by key, everything else replaces. */
function merged(base: Json, patch: Json): Json {
  const out: Json = { ...base }
  for (const [key, value] of Object.entries(patch)) {
    const current = out[key]
    out[key] = isObject(current) && isObject(value) ? merged(current, value) : value
  }
  return out
}

/**
 * The `session` object of the call's setup message.
 *
 * The route's own `session` settings pass through to the provider unchanged,
 * so each provider's field names stay the deployment's business. Three things
 * are the call's and cannot be configured away: the session type, the
 * instructions built here, and the hand-off tool, which is added to any tools
 * the route configures.
 *
 * @param settings - the route's `session` config.
 * @param style - how the voice speaks.
 * @param intro - the thread the call speaks for.
 * @returns the session object to send.
 */
export function sessionSetup(
  settings: Json,
  style: string,
  intro: { title: string, recent: readonly string[] },
): Json {
  const recent = intro.recent.map(text => `- ${clip(text, 700)}`).join('\n')
  const configuredTools = Array.isArray(settings.tools) ? settings.tools : []
  return merged(settings, {
    type: 'realtime',
    instructions: [
      'You are the voice of a DeepSeek Harness thread, on a call with its user.',
      style,
      RULES,
      '',
      `The thread is titled "${intro.title}". Its latest messages before this call:`,
      recent === '' ? '- (none yet)' : recent,
    ].join('\n'),
    tools: [...configuredTools, HANDOFF_TOOL],
  })
}

/** The websocket address of a route's realtime endpoint. */
export function realtimeUrl(route: CallRoute): string {
  const base = route.baseURL.replace(/\/+$/, '').replace(/^http/, 'ws')
  return `${base}/realtime?model=${encodeURIComponent(route.model)}`
}

/**
 * Run one call until either socket closes.
 * @param client - the browser's socket, already upgraded.
 * @param options - the route, the thread, and the limits.
 */
export function runCall(client: WebSocket, options: CallOptions): void {
  const { route, sessionId, control } = options
  const ended = new AbortController()
  const upstream = new WebSocket(realtimeUrl(route), { headers: { Authorization: `Bearer ${route.apiKey}` } })
  let upstreamReady = false
  let intro: { title: string, recent: readonly string[] } | undefined
  let configured = false
  let lastSpoken = ''
  /** The `background_agent` call the running turn will answer. */
  let pendingCall: string | undefined

  const toClient = (event: CallEvent | Record<string, unknown>): void => {
    if (client.readyState === WebSocket.OPEN) client.send(JSON.stringify(event))
  }
  const toUpstream = (event: Record<string, unknown>): void => {
    if (upstream.readyState === WebSocket.OPEN) upstream.send(JSON.stringify(event))
  }
  const end = (message?: string): void => {
    if (ended.signal.aborted) return
    if (message !== undefined) toClient({ type: 'call.error', message })
    ended.abort()
    clearTimeout(limit)
    client.close()
    upstream.close()
  }
  const limit = setTimeout(() => end('The call reached its time limit.'), options.maxCallMs)

  const backendNote = (text: string): void => {
    toUpstream({
      type: 'conversation.item.create',
      item: { type: 'message', role: 'user', content: [{ type: 'input_text', text: `[BACKEND] ${text}` }] },
    })
  }
  const answerTool = (callId: string, output: string, speak: boolean): void => {
    toUpstream({ type: 'conversation.item.create', item: { type: 'function_call_output', call_id: callId, output } })
    if (speak) toUpstream({ type: 'response.create' })
  }

  const configure = (): void => {
    if (configured || !upstreamReady || intro === undefined) return
    configured = true
    toUpstream({ type: 'session.update', session: sessionSetup(route.session, options.style, intro) })
    toClient({ type: 'call.ready', title: intro.title, provider: route.id })
  }

  const delegate = async (callId: string, rawArguments: string): Promise<void> => {
    const steering = pendingCall !== undefined
    try {
      const parsed = JSON.parse(rawArguments) as { prompt?: unknown }
      if (typeof parsed.prompt !== 'string' || parsed.prompt.trim() === '') throw new Error('the request was empty')
      await promptThread(control, sessionId, parsed.prompt, lastSpoken, options.request, ended.signal)
      toClient({ type: 'call.delegated', steering })
      if (steering) answerTool(callId, 'Sent to the thread as steering for the work already running.', false)
      else pendingCall = callId
    } catch (error: unknown) {
      if (ended.signal.aborted) return
      options.warn(`voice-call: handing a request to ${sessionId} failed: ${String(error)}`)
      answerTool(callId, `The request did not reach the thread: ${String(error)}`, true)
    }
  }

  upstream.on('open', () => undefined)
  upstream.on('message', (data: RawData) => {
    const text = data.toString()
    let event: { type?: string, transcript?: string, name?: string, call_id?: string, arguments?: string }
    try {
      event = JSON.parse(text)
    } catch {
      return
    }
    if (event.type === 'session.created') {
      upstreamReady = true
      configure()
    } else if (event.type === 'error') {
      // The provider is the validator of the pass-through session settings, so
      // its refusal has to reach the Host log, not only the browser.
      options.warn(`voice-call: realtime route ${route.id} reported: ${clip(text, 500)}`)
    } else if (event.type === 'conversation.item.input_audio_transcription.completed') {
      lastSpoken = event.transcript ?? ''
    }
    if (client.readyState === WebSocket.OPEN) client.send(text)
    if (event.type === 'response.function_call_arguments.done' && event.name === TOOL && event.call_id !== undefined) {
      void delegate(event.call_id, event.arguments ?? '')
    }
  })
  upstream.on('error', (error: Error) => {
    options.warn(`voice-call: realtime route ${route.id} failed: ${error.message}`)
    end('The speech service connection failed.')
  })
  upstream.on('close', () => end())

  client.on('message', (data: RawData) => {
    const text = data.toString()
    let type: unknown
    try {
      type = (JSON.parse(text) as { type?: unknown }).type
    } catch {
      return
    }
    if (typeof type === 'string' && CLIENT_EVENTS.has(type) && upstream.readyState === WebSocket.OPEN) upstream.send(text)
  })
  client.on('close', () => end())
  client.on('error', () => end())

  void followThread(control, sessionId, options.recentMessages, {
    opened: (opening) => {
      intro = opening
      configure()
    },
    said: text => backendNote(clip(text, options.progressChars)),
    doing: line => backendNote(line),
    turnStart: () => toClient({ type: 'call.thread', working: true }),
    turnEnd: (reason) => {
      toClient({ type: 'call.thread', working: false })
      if (pendingCall === undefined) return
      answerTool(pendingCall, `The thread finished (${reason}). The preceding [BACKEND] messages are the result.`, true)
      pendingCall = undefined
    },
    failed: (error) => {
      options.warn(`voice-call: following ${sessionId} failed: ${String(error)}`)
      end('The connection to the thread was lost.')
    },
  }, ended.signal)
}
