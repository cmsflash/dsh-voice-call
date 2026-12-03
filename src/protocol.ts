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

/** Events the Host half adds to the provider's stream. */
export type CallEvent =
  /** The call is set up: which thread it speaks for and which route answers. */
  | { type: 'call.ready', title: string, provider: string }
  /** The thread took a request, as new work or as steering of running work. */
  | { type: 'call.delegated', steering: boolean }
  /** The thread's turn started or ended. */
  | { type: 'call.thread', working: boolean }
  /** The call cannot continue; the socket closes after this. */
  | { type: 'call.error', message: string }
