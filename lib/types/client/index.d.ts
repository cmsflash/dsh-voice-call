/**
 * Voice-call plugin, browser half: the call button in the composer and the
 * call bar above the frame, both driven by the page's one call controller.
 * @module @dsh-external/dsh-voice-call/client
 */
export type { CallStatus, CallView } from './controller.ts';
export type { CallBarInjected, CallBarProps, CallButtonInjected, CallButtonProps } from './slots.ts';
export type { VoiceCallKey } from './locales.ts';
/** Required services: the slot registry and the copy. */
export declare const inject: string[];
/**
 * Client plugin body.
 * @param ctx - client root context.
 */
export declare function apply(ctx: any): void;
