/**
 * The composer's call button: starts a call with the open thread, and hangs up
 * when that thread is the one on call.
 * @module @dsh-external/dsh-voice-call/client/CallButton
 */

import { Tooltip } from '@deepseek-ai/dsh-client-ui-primitives'
import { IconHangUp, IconPhone } from './icons.tsx'
import type { CallButtonProps } from './slots.ts'
import css from './CallButton.module.css'

/**
 * @param props - the Session, the toggle verb, and the shared call state.
 * @returns the call control.
 */
export function CallButton({ sessionId, toggle, useCall, t }: CallButtonProps) {
  const onCall = useCall(view => view.sessionId === sessionId)
  const failed = useCall(view => view.sessionId === null && view.error !== null)
  const label = onCall
    ? t('action.hangUp')
    : failed ? t('error.connection') : t('action.call')
  const variant = onCall ? css.active : failed ? css.failed : undefined
  return (
    <Tooltip label={label} side="top">
      <button
        type="button"
        className={variant === undefined ? css.button : `${css.button} ${variant}`}
        aria-label={label}
        aria-pressed={onCall}
        onClick={toggle}
      >
        {onCall ? <IconHangUp /> : <IconPhone />}
      </button>
    </Tooltip>
  )
}
