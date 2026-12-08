/**
 * Messages between the browser half and the Host half of one call, beside the
 * realtime provider's own events, which pass through unchanged.
 * @module @dsh-external/dsh-voice-call/protocol
 */

/** Path of the call websocket; one socket is one call. */
export const SOCKET_PATH = '/dsh-voice-call/socket'

/** Path of the microphone capture worklet the browser loads. */
export const WORKLET_PATH = '/dsh-voice-call/capture-worklet.js'

/** Sample rate of both audio directions, PCM16 mono. */
export const SAMPLE_RATE = 24_000

/** Realtime events the browser may send; everything else is dropped. */
export const CLIENT_EVENTS: ReadonlySet<string> = new Set([
  'input_audio_buffer.append',
  'input_audio_buffer.clear',
  'response.cancel',
])

/**
 * Close code the browser sends when the person hangs up. Any other close is a
 * dropped connection, and the Host holds the call open for the browser to
 * resume it.
 */
export const HANG_UP_CODE = 1000

/** Close code the Host sends when a resume names a call that has ended or never existed. */
export const CALL_GONE_CODE = 4404

/** Events the browser sends to the Host half itself; they never reach the provider. */
export type BrowserEvent =
  /** Asks for `call.pong`, so the browser can tell a dead socket from a quiet one. */
  | { type: 'call.ping' }
  /**
   * Something the page saw that can end a call on a phone (hidden, microphone
   * muted, audio stopped). The Host logs it. `at` is the browser's clock in
   * epoch milliseconds, because notes from a suspended page arrive late.
   */
  | { type: 'call.note', what: string, at: number }

/** Events the Host half adds to the provider's stream. */
export type CallEvent =
  /**
   * The call is set up, or resumed after a dropped connection: which thread it
   * speaks for, which route answers, the id a resume names, and how long the
   * Host holds the call after a drop.
   */
  | { type: 'call.ready', callId: string, title: string, provider: string, resumed: boolean, resumeMs: number }
  /** The thread took a request, as new work or as steering of running work. */
  | { type: 'call.delegated', steering: boolean }
  /** The thread's turn started or ended. */
  | { type: 'call.thread', working: boolean }
  /** Answers `call.ping`. */
  | { type: 'call.pong' }
  /** The call cannot continue; the socket closes after this. */
  | { type: 'call.error', message: string }
