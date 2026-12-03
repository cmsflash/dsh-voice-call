/**
 * The frame-wide call bar: what the call is doing, what the voice says, and
 * the two controls a call needs wherever the person is in the app.
 * @module @dsh-external/dsh-voice-call/client/CallBar
 */
import type { CallBarProps } from './slots.ts';
/**
 * @param props - the shared call state and the mute and hang-up verbs.
 * @returns the bar while a call is up, nothing otherwise.
 */
export declare function CallBar({ useCall, setMuted, hangUp, t }: CallBarProps): import("react").JSX.Element | null;
