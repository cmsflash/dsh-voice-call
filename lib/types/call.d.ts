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
    /** How long a call waits for a browser whose connection dropped. */
    readonly resumeMs: number;
    /** How often the Host pings the browser; a ping still unanswered at the next one counts as a drop. */
    readonly heartbeatMs: number;
    readonly log: (message: string) => void;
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
 * One call: the browser's socket, the realtime provider's socket, and the
 * thread the call speaks for.
 *
 * The provider socket and the thread link live as long as the call. The
 * browser socket does not have to: when it drops without a hang-up (a phone
 * locking or leaving the app, a network change), the call waits `resumeMs`
 * for the browser to come back with the call's id, and ends only if it does
 * not. A call that ends logs why on the Host.
 */
export declare class Call {
    private readonly options;
    private readonly onEnd;
    /** What a resuming browser names; unguessable, and only valid for the same Session. */
    readonly id: string;
    private readonly ended;
    private readonly upstream;
    private readonly startedAt;
    private readonly limit;
    private readonly heartbeat;
    private client;
    private clientAlive;
    private attachments;
    private droppedAt;
    private resumeTimer;
    private upstreamReady;
    private intro;
    private configured;
    private lastSpoken;
    /** The `background_agent` call the running turn will answer. */
    private pendingCall;
    /** The provider is producing a response. */
    private responding;
    /** A response the provider should speak once a browser is back to hear it. */
    private owedResponse;
    private threadWorking;
    /** A browser has been given the call's id, so a dropped one can come back. */
    private readySent;
    /**
     * Open the provider socket and the thread link, and attach the first browser socket.
     * @param options - the route, the thread, the limits and the log.
     * @param client - the browser's socket, already upgraded.
     * @param onEnd - called once when the call ends, for whatever reason.
     */
    constructor(options: CallOptions, client: WebSocket, onEnd: (call: Call) => void);
    /** The Session this call speaks for. */
    get sessionId(): string;
    /**
     * Make `client` the call's browser socket: the first one, or one resuming
     * after a drop. A socket still attached is replaced, because a phone can
     * come back before the Host has noticed that its old connection died.
     * @param client - the browser's socket, already upgraded.
     */
    attach(client: WebSocket): void;
    /**
     * End the call: close both sockets, stop following the thread, and log why.
     * @param reason - why, for the Host log.
     * @param message - what the browser is told, when it is still connected.
     */
    end(reason: string, message?: string): void;
    private toClient;
    private toUpstream;
    private sendReady;
    /** A browser socket that stops answering pings is treated as dropped. */
    private beat;
    private clientClosed;
    private fromClient;
    private fromUpstream;
    private configure;
    private backendNote;
    private answerTool;
    private delegate;
}
export {};
