/**
 * The frame-wide call bar: what the call is doing, what the voice says, and
 * the two controls a call needs wherever the person is in the app.
 * @module @dsh-external/dsh-voice-call/client/CallBar
 */

import { IconMicrophoneOutlineRegular, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives'
import { IconHangUp } from './icons.tsx'
import type { CallBarProps } from './slots.ts'
import css from './CallBar.module.css'

/**
 * @param props - the shared call state and the mute and hang-up verbs.
 * @returns the bar while a call is up, nothing otherwise.
 */
export function CallBar({ useCall, setMuted, hangUp, t }: CallBarProps) {
  const status = useCall(view => view.status)
  const title = useCall(view => view.title)
  const muted = useCall(view => view.muted)
  const threadWorking = useCall(view => view.threadWorking)
  const caption = useCall(view => view.caption)
  if (status === 'idle') return null
  const state = status === 'listening' && threadWorking ? t('state.threadWorking') : t(`state.${status}`)
  const muteLabel = muted ? t('action.unmute') : t('action.mute')
  return (
    <div className={css.bar} role="status">
      <span className={status === 'hearing' || status === 'speaking' ? `${css.dot} ${css.live}` : css.dot} />
      <span className={css.text}>
        <span className={css.state}>{title === '' ? state : `${title} · ${state}`}</span>
        {caption === '' ? null : <span className={css.caption}>{caption}</span>}
      </span>
      <Tooltip label={muteLabel} side="bottom">
        <button
          type="button"
          className={muted ? `${css.control} ${css.muted}` : css.control}
          aria-label={muteLabel}
          aria-pressed={muted}
          onClick={() => { setMuted(!muted) }}
        >
          <IconMicrophoneOutlineRegular />
        </button>
      </Tooltip>
      <Tooltip label={t('action.hangUp')} side="bottom">
        <button type="button" className={`${css.control} ${css.hangUp}`} aria-label={t('action.hangUp')} onClick={hangUp}>
          <IconHangUp />
        </button>
      </Tooltip>
    </div>
  )
}
