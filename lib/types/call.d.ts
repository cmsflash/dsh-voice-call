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
import type { SessionControl } from './thread.ts';
/** A resolved realtime route. */
export interface CallRoute {
    readonly id: string;
    readonly model: string;
    /** Base including `/v1`; `http(s)` becomes `ws(s)`. */
    readonly baseURL: string;
    readonly apiKey: string;
}
/** What one call needs from the plugin. */
export interface CallOptions {
    readonly route: CallRoute;
    readonly sessionId: string;
    readonly control: SessionControl;
    readonly recentMessages: number;
    readonly progressChars: number;
    readonly maxCallMs: number;
    readonly warn: (message: string) => void;
}
/** The websocket address of a route's realtime endpoint. */
export declare function realtimeUrl(route: CallRoute): string;
/**
 * Run one call until either socket closes.
 * @param client - the browser's socket, already upgraded.
 * @param options - the route, the thread, and the limits.
 */
export declare function runCall(client: WebSocket, options: CallOptions): void;
