/**
 * `@dsh-external/dsh-voice-call`: a voice call with one thread.
 *
 * A realtime speech model holds the conversation. It cannot do work: it hands
 * every request to the thread the call was started from, and reports what the
 * thread writes. The Host half owns the provider key, the provider socket and
 * the thread link; the browser half owns the microphone, playback and the
 * call controls.
 * @module @dsh-external/dsh-voice-call
 */
import type { Context } from '@deepseek-ai/cordis';
import z from '@deepseek-ai/schemastery';
import type { RequestWording } from './thread.ts';
export { SOCKET_PATH, WORKLET_PATH, SAMPLE_RATE, CLIENT_EVENTS, HANG_UP_CODE, CALL_GONE_CODE } from './protocol.ts';
export type { BrowserEvent, CallEvent } from './protocol.ts';
export { Call, DEFAULT_STYLE, realtimeUrl, sessionSetup } from './call.ts';
export type { CallOptions, CallRoute } from './call.ts';
export { DEFAULT_REQUEST, clip, requestText, toolLine, visibleText } from './thread.ts';
export type { RequestWording } from './thread.ts';
/** Cordis plugin name used by loader diagnostics. */
export declare const name = "voice-call";
/** Services this bundle needs from the Host. */
export declare const inject: string[];
/** One realtime route. The map key is the provider id the browser may name. */
export interface RouteConfig {
    /** Gateway model name, for example `xai/grok-voice-agent`. */
    model: string;
    /** Environment reference holding the key. */
    apiKeyEnv?: string;
    /** Literal key, for a deployment that uses no reference. */
    apiKey?: string;
    /** Route base including `/v1`. */
    baseURL?: string;
    /** Environment reference holding the base. */
    baseURLEnv?: string;
    /**
     * Provider session settings, sent as given in the call's setup message:
     * voice, turn detection, speed, language and whatever else the provider's
     * realtime API accepts. `type` and `instructions` are the call's own, and
     * the hand-off tool is added to any `tools` listed here.
     */
    session?: Record<string, unknown>;
}
/** Bundle config: the routes and what a call tells the speech model. */
export interface Config {
    /** Route a call uses when the browser names none. */
    provider: string;
    providers: Record<string, RouteConfig>;
    /** How the voice speaks: tone, length, what to leave out. */
    style: string;
    /** The wording around each request sent into the thread. */
    request: RequestWording;
    /** How many of the thread's latest messages introduce it to the speech model. */
    recentMessages: number;
    /** Longest thread message passed to the speech model in one piece. */
    progressChars: number;
    /** A call ends itself after this long. */
    maxCallMinutes: number;
    /** How long a call waits for a browser whose connection dropped, such as a phone that locked. */
    resumeSeconds: number;
    /** How often the Host checks that the browser is still there. */
    heartbeatSeconds: number;
}
export declare const Config: z<Config>;
/**
 * Mount the call socket and the capture worklet route.
 * @param ctx - Host context.
 * @param config - bundle config.
 */
export declare function apply(ctx: Context, config: Config): void;
