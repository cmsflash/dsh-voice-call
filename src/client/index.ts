/**
 * Voice-call plugin, browser half: the call button in the composer and the
 * call bar above the frame, both driven by the page's one call controller.
 * @module @dsh-external/dsh-voice-call/client
 */

import { CallBar } from './CallBar.tsx'
import { CallButton } from './CallButton.tsx'
import { CallController } from './controller.ts'
import type { CallBarInjected, CallButtonInjected } from './slots.ts'
import { en, zh } from './locales.ts'

export type { CallStatus, CallView } from './controller.ts'
export type { CallBarInjected, CallBarProps, CallButtonInjected, CallButtonProps } from './slots.ts'
export type { VoiceCallKey } from './locales.ts'

/** Dictionary namespace owned by this plugin. */
const NS = 'voiceCall'

/** Required services: the slot registry and the copy. */
export const inject = ['slots', 'locale']

/**
 * Client plugin body.
 * @param ctx - client root context.
 */
export function apply(ctx: any): void {
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'voice-call: dictionaries')

  const call = new CallController()
  ctx.effect(() => () => { call.dispose() }, 'voice-call: controller')

  // The Host socket does not outlive the connection, and a call that keeps the
  // microphone open after it would be listening to nobody.
  ctx.on('connection/reset', () => { call.hangUp() })

  ctx.slots.inject('conversation.input.right', () => ctx.slots.register({
    name: 'conversation.input.right',
    id: 'voice-call',
    order: -10,
    locale: NS,
    inject: (sessionId: string): CallButtonInjected => ({
      hooks: { call },
      toggle: () => { call.toggle(sessionId) },
    }),
  }, CallButton))

  const barFace: CallBarInjected = { hooks: { call }, setMuted: call.setMuted, hangUp: call.hangUp }
  ctx.slots.inject('shell.overlay', () => ctx.slots.register({
    name: 'shell.overlay',
    id: 'voice-call.bar',
    locale: NS,
    inject: () => barFace,
  }, CallBar))
}
