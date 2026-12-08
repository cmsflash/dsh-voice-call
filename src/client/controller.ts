/**
 * The browser's side of a call: microphone capture, playback, and the socket
 * to the Host half. One controller serves the whole page, so a call survives
 * switching threads and only one call exists at a time.
 *
 * A phone can suspend the page, end the microphone or stop audio when it locks
 * or leaves the app. The call socket dropping is therefore not the end of the
 * call: the controller reconnects with the call's id while the Host holds the
 * call, and restores the microphone, audio and screen wake lock when the page
 * is visible again. What it saw is sent to the Host log as `call.note`.
 * @module @dsh-external/dsh-voice-call/client/controller
 */

import { CALL_GONE_CODE, HANG_UP_CODE, SAMPLE_RATE, SOCKET_PATH, WORKLET_PATH } from '../protocol.ts'
import type { BrowserEvent } from '../protocol.ts'

/** What the call is doing, as the controls show it. */
export type CallStatus = 'idle' | 'connecting' | 'reconnecting' | 'listening' | 'hearing' | 'thinking' | 'speaking'

/** The observable state of the page's one call. */
export interface CallView {
  readonly status: CallStatus
  /** The Session the call speaks for; null while idle. */
  readonly sessionId: string | null
  readonly title: string
  readonly muted: boolean
  /** The thread has a turn running. */
  readonly threadWorking: boolean
  /** What the voice is saying, or said last. */
  readonly caption: string
  /** Why the last call ended abnormally; cleared by the next call. */
  readonly error: 'microphone' | 'connection' | null
}

const IDLE: CallView = {
  status: 'idle', sessionId: null, title: '', muted: false, threadWorking: false, caption: '', error: null,
}

const PING_MS = 10_000
/** A ping unanswered this long marks the socket dead, though the browser still calls it open. */
const PING_DEADLINE_MS = 15_000
/** After the page comes back, how long its first ping may take. */
const WAKE_PING_DEADLINE_MS = 5_000
const RETRY_MAX_MS = 4_000
const MAX_NOTES = 30
/** Close code for a socket the browser gives up on itself. */
const ABANDONED_CODE = 4001

interface WakeLockSentinelLike extends EventTarget {
  release(): Promise<void>
}
type WakeLockNavigator = Navigator & { wakeLock?: { request(type: 'screen'): Promise<WakeLockSentinelLike> } }

function base64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000))
  }
  return btoa(binary)
}

function openMicrophone(): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
  })
}

/** The page's call. Implements the slot framework's observable contract. */
export class CallController {
  private view: CallView = IDLE
  private readonly listeners = new Set<() => void>()
  private socket: WebSocket | undefined
  /** The Host has sent `call.ready` on the current socket. */
  private socketReady = false
  private context: AudioContext | undefined
  private capture: AudioWorkletNode | undefined
  private microphone: MediaStream | undefined
  private source: MediaStreamAudioSourceNode | undefined
  private wakeLock: WakeLockSentinelLike | undefined
  private readonly playing = new Set<AudioBufferSourceNode>()
  private playHead = 0
  private captionOpen = false
  /** Set by the Host's first `call.ready`; a socket that drops after it can resume. */
  private callId: string | undefined
  private resumeMs = 0
  private resumeDeadline = 0
  private retries = 0
  private retryTimer: ReturnType<typeof setTimeout> | undefined
  private pingTimer: ReturnType<typeof setInterval> | undefined
  private wakeCheck: ReturnType<typeof setTimeout> | undefined
  private pingSentAt = 0
  private lastPongAt = 0
  private notes: Extract<BrowserEvent, { type: 'call.note' }>[] = []
  private unwatchPage: (() => void) | undefined

  getSnapshot = (): CallView => this.view

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  private set(patch: Partial<CallView>): void {
    // Audio arrives in bursts of identical state; a new snapshot per chunk
    // would re-render every subscriber once per chunk.
    const keys = Object.keys(patch) as (keyof CallView)[]
    if (keys.every(key => this.view[key] === patch[key])) return
    this.view = { ...this.view, ...patch }
    for (const listener of this.listeners) listener()
  }

  /** Start a call with `sessionId`, or hang up when that call is already up. */
  toggle = (sessionId: string): void => {
    if (this.view.sessionId === sessionId) this.hangUp()
    else void this.start(sessionId)
  }

  setMuted = (muted: boolean): void => {
    if (this.view.status !== 'idle') this.set({ muted })
  }

  hangUp = (): void => { this.end(null) }

  private async start(sessionId: string): Promise<void> {
    this.end(null)
    this.set({ ...IDLE, status: 'connecting', sessionId })
    let microphone: MediaStream
    try {
      microphone = await openMicrophone()
    } catch {
      this.set({ ...IDLE, error: 'microphone' })
      return
    }
    // Hung up, or another call started, while the permission prompt was open.
    if (this.view.sessionId !== sessionId || this.view.status !== 'connecting') {
      for (const track of microphone.getTracks()) track.stop()
      return
    }
    const context = this.context = new AudioContext({ sampleRate: SAMPLE_RATE })
    try {
      await context.audioWorklet.addModule(WORKLET_PATH)
    } catch {
      for (const track of microphone.getTracks()) track.stop()
      this.end('microphone')
      return
    }
    if (this.context !== context) {
      for (const track of microphone.getTracks()) track.stop()
      return
    }
    context.onstatechange = () => {
      this.note(`audio ${context.state}`)
      if (context.state !== 'running' && context.state !== 'closed' && document.visibilityState === 'visible') {
        void context.resume().catch(() => undefined)
      }
    }
    const capture = this.capture = new AudioWorkletNode(context, 'dsh-voice-call-capture')
    capture.port.onmessage = ({ data }: MessageEvent<ArrayBuffer>) => {
      const socket = this.socket
      if (this.view.muted || !this.socketReady || socket?.readyState !== WebSocket.OPEN) return
      socket.send(JSON.stringify({ type: 'input_audio_buffer.append', audio: base64(data) }))
    }
    this.useMicrophone(microphone)
    this.openSocket(undefined)
    this.pingTimer = setInterval(() => { this.ping(PING_DEADLINE_MS) }, PING_MS)
    this.unwatchPage = this.watchPage()
    this.requestWakeLock()
  }

  private useMicrophone(microphone: MediaStream): void {
    const context = this.context
    const capture = this.capture
    if (context === undefined || capture === undefined) return
    for (const track of this.microphone?.getTracks() ?? []) track.stop()
    this.source?.disconnect()
    this.microphone = microphone
    for (const track of microphone.getAudioTracks()) {
      track.onmute = () => { this.note('microphone muted') }
      track.onunmute = () => { this.note('microphone unmuted') }
      track.onended = () => {
        this.note('microphone ended')
        if (document.visibilityState === 'visible') void this.reopenMicrophone()
      }
    }
    const source = this.source = context.createMediaStreamSource(microphone)
    source.connect(capture)
  }

  private async reopenMicrophone(): Promise<void> {
    const context = this.context
    let microphone: MediaStream
    try {
      microphone = await openMicrophone()
    } catch {
      this.note('microphone could not be reopened')
      this.end('microphone')
      return
    }
    if (this.context !== context) {
      for (const track of microphone.getTracks()) track.stop()
      return
    }
    this.note('microphone reopened')
    this.useMicrophone(microphone)
  }

  private openSocket(resume: string | undefined): void {
    const sessionId = this.view.sessionId
    if (sessionId === null) return
    const scheme = location.protocol === 'https:' ? 'wss' : 'ws'
    const query = `session=${encodeURIComponent(sessionId)}${resume === undefined ? '' : `&resume=${encodeURIComponent(resume)}`}`
    const socket = this.socket = new WebSocket(`${scheme}://${location.host}${SOCKET_PATH}?${query}`)
    this.socketReady = false
    this.pingSentAt = 0
    this.lastPongAt = 0
    socket.onmessage = (message) => {
      if (this.socket === socket) this.receive(JSON.parse(String(message.data)))
    }
    socket.onclose = (event) => {
      if (this.socket !== socket) return
      this.socket = undefined
      this.socketReady = false
      this.dropped(event.code)
    }
  }

  /** The call socket closed, or stopped answering, without a hang-up. */
  private dropped(code: number): void {
    if (this.view.status === 'idle') return
    if (this.callId === undefined || code === HANG_UP_CODE || code === CALL_GONE_CODE || this.resumeMs === 0) {
      this.end('connection')
      return
    }
    if (this.view.status !== 'reconnecting') {
      this.note(`call connection dropped (code ${code})`)
      this.hush()
      this.retries = 0
      // A little before the Host gives up, so the last attempt can still land.
      this.resumeDeadline = Date.now() + Math.max(this.resumeMs - 2_000, 0)
      this.set({ status: 'reconnecting' })
    }
    this.scheduleRetry()
  }

  private scheduleRetry(): void {
    clearTimeout(this.retryTimer)
    if (Date.now() >= this.resumeDeadline) {
      this.end('connection')
      return
    }
    const delay = Math.min(500 * 2 ** this.retries, RETRY_MAX_MS)
    this.retries++
    this.retryTimer = setTimeout(() => { this.retryNow() }, delay)
  }

  private retryNow(): void {
    clearTimeout(this.retryTimer)
    this.retryTimer = undefined
    if (this.view.status !== 'reconnecting' || this.socket !== undefined || this.callId === undefined) return
    if (Date.now() >= this.resumeDeadline) {
      this.end('connection')
      return
    }
    this.openSocket(this.callId)
  }

  /** Give up on a socket the browser still calls open, and resume on a new one. */
  private abandon(reason: string): void {
    const socket = this.socket
    if (socket === undefined) return
    this.note(reason)
    this.socket = undefined
    this.socketReady = false
    socket.close(ABANDONED_CODE, reason)
    this.dropped(ABANDONED_CODE)
  }

  private ping(deadlineMs: number): void {
    const socket = this.socket
    if (!this.socketReady || socket?.readyState !== WebSocket.OPEN) return
    const now = Date.now()
    if (this.pingSentAt > this.lastPongAt) {
      if (now - this.pingSentAt > deadlineMs) this.abandon('call connection stopped answering')
      return
    }
    this.pingSentAt = now
    socket.send(JSON.stringify({ type: 'call.ping' } satisfies BrowserEvent))
  }

  /** Record what the page saw; the Host logs it once a call socket is up. */
  private note(what: string): void {
    if (this.view.status === 'idle') return
    this.notes.push({ type: 'call.note', what, at: Date.now() })
    if (this.notes.length > MAX_NOTES) this.notes.splice(0, this.notes.length - MAX_NOTES)
    this.flushNotes()
  }

  private flushNotes(): void {
    const socket = this.socket
    if (!this.socketReady || socket?.readyState !== WebSocket.OPEN) return
    for (const note of this.notes) socket.send(JSON.stringify(note))
    this.notes = []
  }

  private requestWakeLock(): void {
    const wakeLock = (navigator as WakeLockNavigator).wakeLock
    if (wakeLock === undefined || this.wakeLock !== undefined || document.visibilityState !== 'visible') return
    const context = this.context
    wakeLock.request('screen').then((lock) => {
      if (this.context !== context || this.wakeLock !== undefined) {
        void lock.release()
        return
      }
      this.wakeLock = lock
      lock.addEventListener('release', () => {
        if (this.wakeLock !== lock) return
        this.wakeLock = undefined
        this.note('screen wake lock released')
      })
    }, (error: unknown) => { this.note(`screen wake lock refused: ${String(error)}`) })
  }

  /** The page became visible again: bring back what the phone took away while it was not. */
  private wake(): void {
    const context = this.context
    if (context !== undefined && context.state !== 'running' && context.state !== 'closed') {
      void context.resume().catch(() => undefined)
    }
    this.requestWakeLock()
    if (this.microphone?.getAudioTracks().some(track => track.readyState === 'ended') === true) {
      void this.reopenMicrophone()
    }
    if (this.view.status === 'reconnecting') {
      this.retries = 0
      if (this.socket === undefined) this.retryNow()
      return
    }
    // The socket may have died while the page was suspended without the
    // browser noticing; a quick ping tells.
    this.lastPongAt = Math.max(this.lastPongAt, this.pingSentAt)
    this.ping(WAKE_PING_DEADLINE_MS)
    clearTimeout(this.wakeCheck)
    this.wakeCheck = setTimeout(() => { this.ping(WAKE_PING_DEADLINE_MS) }, WAKE_PING_DEADLINE_MS + 500)
  }

  private watchPage(): () => void {
    const visibility = (): void => {
      this.note(`page ${document.visibilityState}`)
      if (document.visibilityState === 'visible') this.wake()
    }
    const freeze = (): void => { this.note('page frozen') }
    const resume = (): void => { this.note('page resumed') }
    // Some phones only let audio start again from a touch.
    const touch = (): void => {
      const context = this.context
      if (context !== undefined && context.state !== 'running' && context.state !== 'closed') void context.resume().catch(() => undefined)
    }
    const network = (): void => { this.note(navigator.onLine ? 'network online' : 'network offline') }
    document.addEventListener('visibilitychange', visibility)
    document.addEventListener('freeze', freeze)
    document.addEventListener('resume', resume)
    document.addEventListener('pointerdown', touch, true)
    window.addEventListener('online', network)
    window.addEventListener('offline', network)
    return () => {
      document.removeEventListener('visibilitychange', visibility)
      document.removeEventListener('freeze', freeze)
      document.removeEventListener('resume', resume)
      document.removeEventListener('pointerdown', touch, true)
      window.removeEventListener('online', network)
      window.removeEventListener('offline', network)
    }
  }

  private receive(event: { type: string, [key: string]: any }): void {
    switch (event.type) {
      case 'call.ready': {
        const resumed = event.resumed === true
        this.callId = String(event.callId)
        this.resumeMs = typeof event.resumeMs === 'number' ? event.resumeMs : 0
        this.socketReady = true
        this.retries = 0
        this.set({ title: String(event.title ?? ''), status: 'listening' })
        if (resumed) this.note('call resumed')
        this.flushNotes()
        break
      }
      case 'call.pong':
        this.lastPongAt = Date.now()
        break
      case 'call.thread':
        this.set({ threadWorking: event.working === true })
        break
      case 'call.error':
        this.end('connection')
        break
      case 'input_audio_buffer.speech_started':
        this.hush()
        this.captionOpen = false
        this.set({ status: 'hearing' })
        break
      case 'input_audio_buffer.speech_stopped':
        this.set({ status: 'thinking' })
        break
      case 'response.output_audio.delta':
      case 'response.audio.delta':
        this.play(String(event.delta))
        this.set({ status: 'speaking' })
        break
      case 'response.output_audio_transcript.delta':
      case 'response.audio_transcript.delta':
        this.set({ caption: this.captionOpen ? this.view.caption + String(event.delta) : String(event.delta) })
        this.captionOpen = true
        break
      case 'response.done':
        this.captionOpen = false
        if (this.playing.size === 0 && this.view.status !== 'idle' && this.view.status !== 'hearing') {
          this.set({ status: 'listening' })
        }
        break
    }
  }

  private play(encoded: string): void {
    const context = this.context
    if (context === undefined) return
    const raw = atob(encoded)
    const samples = raw.length >> 1
    const buffer = context.createBuffer(1, samples, SAMPLE_RATE)
    const channel = buffer.getChannelData(0)
    for (let i = 0; i < samples; i++) {
      const value = raw.charCodeAt(2 * i) | (raw.charCodeAt(2 * i + 1) << 8)
      channel[i] = (value >= 0x8000 ? value - 0x10000 : value) / 0x8000
    }
    const source = context.createBufferSource()
    source.buffer = buffer
    source.connect(context.destination)
    this.playHead = Math.max(this.playHead, context.currentTime + 0.05)
    source.start(this.playHead)
    this.playHead += buffer.duration
    this.playing.add(source)
    source.onended = () => {
      this.playing.delete(source)
      if (this.playing.size === 0 && this.view.status === 'speaking') this.set({ status: 'listening' })
    }
  }

  /** Stop everything queued for playback: the person started speaking, or the line dropped. */
  private hush(): void {
    for (const source of this.playing) {
      source.onended = null
      source.stop()
    }
    this.playing.clear()
    this.playHead = 0
  }

  private end(error: CallView['error']): void {
    const socket = this.socket
    this.socket = undefined
    this.socketReady = false
    this.callId = undefined
    this.resumeMs = 0
    this.notes = []
    clearTimeout(this.retryTimer)
    clearTimeout(this.wakeCheck)
    clearInterval(this.pingTimer)
    this.retryTimer = this.wakeCheck = this.pingTimer = undefined
    this.unwatchPage?.()
    this.unwatchPage = undefined
    this.hush()
    for (const track of this.microphone?.getTracks() ?? []) {
      track.onended = null
      track.stop()
    }
    this.microphone = undefined
    this.source = undefined
    this.capture = undefined
    void this.context?.close()
    this.context = undefined
    void this.wakeLock?.release()
    this.wakeLock = undefined
    if (socket !== undefined && socket.readyState <= WebSocket.OPEN) socket.close(HANG_UP_CODE)
    if (this.view.status !== 'idle' || error !== null) this.set({ ...IDLE, error })
  }

  dispose(): void {
    this.end(null)
    this.listeners.clear()
  }
}
