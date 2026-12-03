/**
 * The composer's call button: starts a call with the open thread, and hangs up
 * when that thread is the one on call.
 * @module @dsh-external/dsh-voice-call/client/CallButton
 */
import type { CallButtonProps } from './slots.ts';
/**
 * @param props - the Session, the toggle verb, and the shared call state.
 * @returns the call control.
 */
export declare function CallButton({ sessionId, toggle, useCall, t }: CallButtonProps): import("react").JSX.Element;
