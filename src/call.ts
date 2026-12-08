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

import { randomUUID } from 'node:crypto'
import { WebSocket } from 'ws'
import type { RawData } from 'ws'
import { CLIENT_EVENTS, HANG_UP_CODE } from './protocol.ts'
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
  /** How long a call waits for a browser whose connection dropped. */
  readonly resumeMs: number
  /** How often the Host pings the browser; a ping still unanswered at the next one counts as a drop. */
  readonly heartbeatMs: number
  readonly log: (message: string) => void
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

/** Shortest form of a call id for log lines. */
function short(id: string): string {
  return id.slice(0, 8)
}

function seconds(ms: number): string {
  return `${Math.round(ms / 1000)} s`
}

/**
 * One call: the browser's socket, the realtime provider's socket, and the
 * thread the call speaks for.
 *
 * The provider socket and the thread link live as long as the call. The
 * browser socket does not have to: when it drops without a hang-up (a phone
 * locking or leaving the app, a network change), the call waits `resumeMs`
 * for the browser to come back with the call's id, and ends only if it does
 * not. A call that ends logs why on the Host.
 */
export class Call {
  /** What a resuming browser names; unguessable, and only valid for the same Session. */
  readonly id: string = randomUUID()
  private readonly ended = new AbortController()
  private readonly upstream: WebSocket
  private readonly startedAt = Date.now()
  private readonly limit: ReturnType<typeof setTimeout>
  private readonly heartbeat: ReturnType<typeof setInterval>
  private client: WebSocket | undefined
  private clientAlive = false
  private attachments = 0
  private droppedAt: number | undefined
  private resumeTimer: ReturnType<typeof setTimeout> | undefined
  private upstreamReady = false
  private intro: { title: string, recent: readonly string[] } | undefined
  private configured = false
  private lastSpoken = ''
  /** The `background_agent` call the running turn will answer. */
  private pendingCall: string | undefined
  /** The provider is producing a response. */
  private responding = false
  /** A response the provider should speak once a browser is back to hear it. */
  private owedResponse = false
  private threadWorking = false
  /** A browser has been given the call's id, so a dropped one can come back. */
  private readySent = false

  /**
   * Open the provider socket and the thread link, and attach the first browser socket.
   * @param options - the route, the thread, the limits and the log.
   * @param client - the browser's socket, already upgraded.
   * @param onEnd - called once when the call ends, for whatever reason.
   */
  constructor(private readonly options: CallOptions, client: WebSocket, private readonly onEnd: (call: Call) => void) {
    const { route } = options
    this.upstream = new WebSocket(realtimeUrl(route), { headers: { Authorization: `Bearer ${route.apiKey}` } })
    this.limit = setTimeout(() => { this.end('reached its time limit', 'The call reached its time limit.') }, options.maxCallMs)
    this.heartbeat = setInterval(() => { this.beat() }, options.heartbeatMs)
    options.log(`voice-call: call ${short(this.id)} started with ${options.sessionId} on route ${route.id}`)
    this.attach(client)
    this.upstream.on('message', (data: RawData) => { this.fromUpstream(data) })
    this.upstream.on('error', (error: Error) => {
      options.warn(`voice-call: realtime route ${route.id} failed: ${error.message}`)
      this.end(`speech service connection failed: ${error.message}`, 'The speech service connection failed.')
    })
    this.upstream.on('close', (code: number, reason: Buffer) => {
      const detail = reason.length > 0 ? `: ${clip(reason.toString(), 200)}` : ''
      this.end(`speech service closed its connection (code ${code}${detail})`, 'The speech service ended the call.')
    })
    void followThread(options.control, options.sessionId, options.recentMessages, {
      opened: (opening) => {
        this.intro = opening
        this.configure()
      },
      said: text => { this.backendNote(clip(text, options.progressChars)) },
      doing: line => { this.backendNote(line) },
      turnStart: () => {
        this.threadWorking = true
        this.toClient({ type: 'call.thread', working: true })
      },
      turnEnd: (reason) => {
        this.threadWorking = false
        this.toClient({ type: 'call.thread', working: false })
        if (this.pendingCall === undefined) return
        this.answerTool(this.pendingCall, `The thread finished (${reason}). The preceding [BACKEND] messages are the result.`, true)
        this.pendingCall = undefined
      },
      failed: (error) => {
        options.warn(`voice-call: following ${options.sessionId} failed: ${String(error)}`)
        this.end(`lost the thread: ${String(error)}`, 'The connection to the thread was lost.')
      },
    }, this.ended.signal)
  }

  /** The Session this call speaks for. */
  get sessionId(): string {
    return this.options.sessionId
  }

  /**
   * Make `client` the call's browser socket: the first one, or one resuming
   * after a drop. A socket still attached is replaced, because a phone can
   * come back before the Host has noticed that its old connection died.
   * @param client - the browser's socket, already upgraded.
   */
  attach(client: WebSocket): void {
    const previous = this.client
    this.client = client
    this.clientAlive = true
    this.attachments++
    clearTimeout(this.resumeTimer)
    this.resumeTimer = undefined
    if (previous !== undefined) {
      this.options.log(`voice-call: call ${short(this.id)} resumed; the browser's earlier connection was still open and is replaced`)
      previous.close(4000, 'replaced by a resumed connection')
    } else if (this.droppedAt !== undefined) {
      this.options.log(`voice-call: call ${short(this.id)} resumed ${seconds(Date.now() - this.droppedAt)} after the browser dropped`)
    }
    this.droppedAt = undefined
    client.on('pong', () => { if (this.client === client) this.clientAlive = true })
    client.on('message', (data: RawData) => { this.fromClient(client, data) })
    client.on('close', (code: number, reason: Buffer) => { this.clientClosed(client, code, reason.toString()) })
    // ws always follows 'error' with 'close', which decides what the call does.
    client.on('error', () => undefined)
    if (!this.configured) return
    this.sendReady()
    this.toClient({ type: 'call.thread', working: this.threadWorking })
    if (this.owedResponse) {
      this.owedResponse = false
      this.toUpstream({ type: 'response.create' })
    }
  }

  /**
   * End the call: close both sockets, stop following the thread, and log why.
   * @param reason - why, for the Host log.
   * @param message - what the browser is told, when it is still connected.
   */
  end(reason: string, message?: string): void {
    if (this.ended.signal.aborted) return
    if (message !== undefined) this.toClient({ type: 'call.error', message })
    this.ended.abort()
    clearTimeout(this.limit)
    clearTimeout(this.resumeTimer)
    clearInterval(this.heartbeat)
    this.options.log(`voice-call: call ${short(this.id)} ended after ${seconds(Date.now() - this.startedAt)}: ${reason}`)
    this.client?.close(HANG_UP_CODE)
    this.client = undefined
    this.upstream.close()
    this.onEnd(this)
  }

  private toClient(event: CallEvent | Record<string, unknown>): void {
    if (this.client?.readyState === WebSocket.OPEN) this.client.send(JSON.stringify(event))
  }

  private toUpstream(event: Record<string, unknown>): void {
    if (this.upstream.readyState === WebSocket.OPEN) this.upstream.send(JSON.stringify(event))
  }

  private sendReady(): void {
    if (this.intro === undefined || this.client?.readyState !== WebSocket.OPEN) return
    this.readySent = true
    this.toClient({
      type: 'call.ready',
      callId: this.id,
      title: this.intro.title,
      provider: this.options.route.id,
      resumed: this.attachments > 1,
      resumeMs: this.options.resumeMs,
    })
  }

  /** A browser socket that stops answering pings is treated as dropped. */
  private beat(): void {
    const client = this.client
    if (client === undefined || client.readyState !== WebSocket.OPEN) return
    if (!this.clientAlive) {
      this.options.log(`voice-call: call ${short(this.id)}: the browser stopped answering pings`)
      client.terminate()
      return
    }
    this.clientAlive = false
    client.ping()
  }

  private clientClosed(client: WebSocket, code: number, reason: string): void {
    if (this.client !== client || this.ended.signal.aborted) return
    this.client = undefined
    if (code === HANG_UP_CODE) {
      this.end('hung up')
      return
    }
    if (!this.readySent) {
      this.end(`the browser left before the call was set up (code ${code})`)
      return
    }
    this.droppedAt = Date.now()
    const detail = reason === '' ? '' : `: ${clip(reason, 200)}`
    this.options.log(`voice-call: call ${short(this.id)}: the browser's connection dropped (code ${code}${detail}); holding the call for ${seconds(this.options.resumeMs)}`)
    // Nobody is listening: stop the voice mid-sentence and let it speak again
    // once the browser is back, rather than talk to an empty line.
    if (this.responding) {
      this.owedResponse = true
      this.toUpstream({ type: 'response.cancel' })
    }
    this.toUpstream({ type: 'input_audio_buffer.clear' })
    this.resumeTimer = setTimeout(() => {
      this.end(`the browser did not come back within ${seconds(this.options.resumeMs)}`)
    }, this.options.resumeMs)
  }

  private fromClient(client: WebSocket, data: RawData): void {
    const text = data.toString()
    let event: { type?: unknown, what?: unknown, at?: unknown }
    try {
      event = JSON.parse(text)
    } catch {
      return
    }
    if (event.type === 'call.ping') {
      if (client.readyState === WebSocket.OPEN) client.send(JSON.stringify({ type: 'call.pong' } satisfies CallEvent))
      return
    }
    if (event.type === 'call.note') {
      const what = typeof event.what === 'string' ? clip(event.what, 200) : '?'
      const late = typeof event.at === 'number' ? Date.now() - event.at : 0
      this.options.log(`voice-call: call ${short(this.id)} browser: ${what}${late > 2000 ? ` (${seconds(late)} ago)` : ''}`)
      return
    }
    if (client !== this.client) return
    if (typeof event.type === 'string' && CLIENT_EVENTS.has(event.type)) this.toUpstream(event as Record<string, unknown>)
  }

  private fromUpstream(data: RawData): void {
    const text = data.toString()
    let event: { type?: string, transcript?: string, name?: string, call_id?: string, arguments?: string }
    try {
      event = JSON.parse(text)
    } catch {
      return
    }
    switch (event.type) {
      case 'session.created':
        this.upstreamReady = true
        this.configure()
        break
      case 'error':
        // The provider is the validator of the pass-through session settings, so
        // its refusal has to reach the Host log, not only the browser.
        this.options.warn(`voice-call: realtime route ${this.options.route.id} reported: ${clip(text, 500)}`)
        break
      case 'conversation.item.input_audio_transcription.completed':
        this.lastSpoken = event.transcript ?? ''
        break
      case 'response.created':
        this.responding = true
        break
      case 'response.done':
        this.responding = false
        break
    }
    if (this.client?.readyState === WebSocket.OPEN) this.client.send(text)
    if (event.type === 'response.function_call_arguments.done' && event.name === TOOL && event.call_id !== undefined) {
      void this.delegate(event.call_id, event.arguments ?? '')
    }
  }

  private configure(): void {
    if (this.configured || !this.upstreamReady || this.intro === undefined) return
    this.configured = true
    this.toUpstream({ type: 'session.update', session: sessionSetup(this.options.route.session, this.options.style, this.intro) })
    this.sendReady()
  }

  private backendNote(text: string): void {
    this.toUpstream({
      type: 'conversation.item.create',
      item: { type: 'message', role: 'user', content: [{ type: 'input_text', text: `[BACKEND] ${text}` }] },
    })
  }

  private answerTool(callId: string, output: string, speak: boolean): void {
    this.toUpstream({ type: 'conversation.item.create', item: { type: 'function_call_output', call_id: callId, output } })
    if (!speak) return
    if (this.client === undefined) this.owedResponse = true
    else this.toUpstream({ type: 'response.create' })
  }

  private async delegate(callId: string, rawArguments: string): Promise<void> {
    const steering = this.pendingCall !== undefined
    try {
      const parsed = JSON.parse(rawArguments) as { prompt?: unknown }
      if (typeof parsed.prompt !== 'string' || parsed.prompt.trim() === '') throw new Error('the request was empty')
      await promptThread(this.options.control, this.options.sessionId, parsed.prompt, this.lastSpoken, this.options.request, this.ended.signal)
      this.toClient({ type: 'call.delegated', steering })
      if (steering) this.answerTool(callId, 'Sent to the thread as steering for the work already running.', false)
      else this.pendingCall = callId
    } catch (error: unknown) {
      if (this.ended.signal.aborted) return
      this.options.warn(`voice-call: handing a request to ${this.options.sessionId} failed: ${String(error)}`)
      this.answerTool(callId, `The request did not reach the thread: ${String(error)}`, true)
    }
  }
}
