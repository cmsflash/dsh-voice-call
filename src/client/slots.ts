/**
 * The call entries' injected faces: the call button in the composer and the
 * call bar in the shell overlay share one controller.
 * @module @dsh-external/dsh-voice-call/client/slots
 */

import type { HostObservable, InjectFace, PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
// Type-only: pulls this package's LocaleNamespaceMap merge (the 'voiceCall' seat).
import type {} from './locales.ts'
import type { CallView } from './controller.ts'

/** Injected face of the composer's call button. */
export interface CallButtonInjected {
  hooks: { call: HostObservable<CallView> }
  /** Start a call with this Session, or hang up when it is the one on call. */
  toggle: () => void
}

/** Full props of the composer's call button. */
export type CallButtonProps = { sessionId: string } & InjectFace<CallButtonInjected> & PropsLocale<'voiceCall'>

/** Injected face of the frame-wide call bar. */
export interface CallBarInjected {
  hooks: { call: HostObservable<CallView> }
  setMuted: (muted: boolean) => void
  hangUp: () => void
}

/** Full props of the frame-wide call bar. */
export type CallBarProps = InjectFace<CallBarInjected> & PropsLocale<'voiceCall'>
