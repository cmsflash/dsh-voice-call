/**
 * The browser's side of a call: microphone capture, playback, and the socket
 * to the Host half. One controller serves the whole page, so a call survives
 * switching threads and only one call exists at a time.
 * @module @dsh-external/dsh-voice-call/client/controller
 */

import { SAMPLE_RATE, SOCKET_PATH, WORKLET_PATH } from '../protocol.ts'

/** What the call is doing, as the controls show it. */
export type CallStatus = 'idle' | 'connecting' | 'listening' | 'hearing' | 'thinking' | 'speaking'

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

function base64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000))
  }
  return btoa(binary)
}

/** The page's call. Implements the slot framework's observable contract. */
export class CallController {
  private view: CallView = IDLE
  private readonly listeners = new Set<() => void>()
  private socket: WebSocket | undefined
  private context: AudioContext | undefined
  private microphone: MediaStream | undefined
  private wakeLock: { release(): Promise<void> } | undefined
  private readonly playing = new Set<AudioBufferSourceNode>()
  private playHead = 0
  private captionOpen = false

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
      microphone = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
      })
    } catch {
      this.set({ ...IDLE, error: 'microphone' })
      return
    }
    // Hung up, or another call started, while the permission prompt was open.
    if (this.view.sessionId !== sessionId || this.view.status !== 'connecting') {
      for (const track of microphone.getTracks()) track.stop()
      return
    }
    this.microphone = microphone
    const context = this.context = new AudioContext({ sampleRate: SAMPLE_RATE })
    try {
      await context.audioWorklet.addModule(WORKLET_PATH)
    } catch {
      this.end('microphone')
      return
    }
    if (this.context !== context) return

    const scheme = location.protocol === 'https:' ? 'wss' : 'ws'
    const socket = this.socket = new WebSocket(
      `${scheme}://${location.host}${SOCKET_PATH}?session=${encodeURIComponent(sessionId)}`,
    )
    socket.onmessage = (message) => {
      if (this.socket === socket) this.receive(JSON.parse(String(message.data)))
    }
    socket.onclose = () => {
      if (this.socket === socket) this.end(this.view.status === 'idle' ? null : 'connection')
    }

    const capture = new AudioWorkletNode(context, 'dsh-voice-call-capture')
    capture.port.onmessage = ({ data }: MessageEvent<ArrayBuffer>) => {
      if (this.view.muted || socket.readyState !== WebSocket.OPEN) return
      socket.send(JSON.stringify({ type: 'input_audio_buffer.append', audio: base64(data) }))
    }
    context.createMediaStreamSource(microphone).connect(capture)

    const wakeLock = (navigator as Navigator & { wakeLock?: { request(type: 'screen'): Promise<{ release(): Promise<void> }> } }).wakeLock
    void wakeLock?.request('screen').then((lock) => {
      if (this.context === context) this.wakeLock = lock
      else void lock.release()
    }, () => undefined)
  }

  private receive(event: { type: string, [key: string]: any }): void {
    switch (event.type) {
      case 'call.ready':
        this.set({ title: String(event.title ?? ''), status: 'listening' })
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

  /** Stop everything queued for playback: the person started speaking. */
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
    this.hush()
    for (const track of this.microphone?.getTracks() ?? []) track.stop()
    this.microphone = undefined
    void this.context?.close()
    this.context = undefined
    void this.wakeLock?.release()
    this.wakeLock = undefined
    if (socket !== undefined && socket.readyState <= WebSocket.OPEN) socket.close()
    if (this.view.status !== 'idle' || error !== null) this.set({ ...IDLE, error })
  }

  dispose(): void {
    this.end(null)
    this.listeners.clear()
  }
}
