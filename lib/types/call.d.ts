/**
 * One call: the browser's socket, the realtime provider's socket, and the
 * thread the call speaks for.
 *
 * Audio and the provider's events pass through. This module adds three things:
 * the session setup that tells the speech model whom it speaks for, the
 * `background_agent` tool that hands work to the thread, and the thread's
 * progress, injected as text the speech model can report from.
 * @module @dsh-external/dsh-voice-call/call
 */
import { WebSocket } from 'ws';
import type { RequestWording, SessionControl } from './thread.ts';
/** A resolved realtime route. */
export interface CallRoute {
    readonly id: string;
    readonly model: string;
    /** Base including `/v1`; `http(s)` becomes `ws(s)`. */
    readonly baseURL: string;
    readonly apiKey: string;
    /** Provider session settings, passed through in the setup message. */
    readonly session: Record<string, unknown>;
}
/** What one call needs from the plugin. */
export interface CallOptions {
    readonly route: CallRoute;
    readonly sessionId: string;
    readonly control: SessionControl;
    /** How the voice speaks. */
    readonly style: string;
    /** The wording around each request sent into the thread. */
    readonly request: RequestWording;
    readonly recentMessages: number;
    readonly progressChars: number;
    readonly maxCallMs: number;
    readonly warn: (message: string) => void;
}
/** How the voice speaks, when the deployment configures no `style`. */
export declare const DEFAULT_STYLE = "Speak briefly and naturally, one or two sentences at a time. Never read out code, tables, diffs or long paths.";
type Json = Record<string, unknown>;
/**
 * The `session` object of the call's setup message.
 *
 * The route's own `session` settings pass through to the provider unchanged,
 * so each provider's field names stay the deployment's business. Three things
 * are the call's and cannot be configured away: the session type, the
 * instructions built here, and the hand-off tool, which is added to any tools
 * the route configures.
 *
 * @param settings - the route's `session` config.
 * @param style - how the voice speaks.
 * @param intro - the thread the call speaks for.
 * @returns the session object to send.
 */
export declare function sessionSetup(settings: Json, style: string, intro: {
    title: string;
    recent: readonly string[];
}): Json;
/** The websocket address of a route's realtime endpoint. */
export declare function realtimeUrl(route: CallRoute): string;
/**
 * Run one call until either socket closes.
 * @param client - the browser's socket, already upgraded.
 * @param options - the route, the thread, and the limits.
 */
export declare function runCall(client: WebSocket, options: CallOptions): void;
export {};
