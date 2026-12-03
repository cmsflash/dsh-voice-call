/**
 * The link between a call and the Session it speaks for: one follow stream for
 * the life of the call, and prompts delivered as steering messages.
 * @module @dsh-external/dsh-voice-call/thread
 */
/** The two `sessionController` methods a call uses. */
export interface SessionControl {
    prompt(request: {
        requestId: string;
        sessionId: string;
        mode: 'queue' | 'steer';
        content: readonly {
            type: 'text';
            text: string;
        }[];
        clientTimeZone?: string;
    }, signal: AbortSignal): Promise<unknown>;
    follow(request: {
        address: {
            kind: 'session';
            sessionId: string;
        };
        maxMessages?: number;
        stepDetail?: 'collapsed' | 'full';
    }, signal: AbortSignal): AsyncIterable<FollowFrame>;
}
interface FollowFrame {
    readonly type: string;
    readonly cursor?: number;
    readonly projections?: {
        readonly values?: {
            readonly title?: unknown;
        };
    };
    readonly records?: readonly {
        readonly event?: SessionEvent;
    }[];
    readonly event?: SessionEvent;
}
interface SessionEvent {
    readonly type: string;
    readonly seq: number;
    readonly data: any;
}
/** What a call hears from its thread. */
export interface ThreadListener {
    /** The follow stream opened: the thread's title and its latest messages. */
    opened(intro: {
        title: string;
        recent: readonly string[];
    }): void;
    /** The thread wrote user-visible text. */
    said(text: string): void;
    /** The thread started a tool call. */
    doing(line: string): void;
    turnStart(): void;
    turnEnd(reason: string): void;
    /** The stream ended without the call asking for it. */
    failed(error: unknown): void;
}
/** Shorten `text` to `max` characters, marking the cut. */
export declare function clip(text: string, max: number): string;
/** The user-visible text of one assistant message, without its reasoning. */
export declare function visibleText(message: {
    content?: readonly {
        type: string;
        text?: string;
    }[];
} | undefined): string;
/** One spoken-progress line for a tool call: its name and its own description when it has one. */
export declare function toolLine(data: {
    name?: string;
    arguments?: string;
}): string;
/**
 * Follow one Session until `signal` aborts.
 *
 * @param control - the Host's session controller.
 * @param sessionId - the Session the call speaks for.
 * @param recentMessages - how many of its latest messages introduce it.
 * @param listener - receives the thread's activity in log order.
 * @param signal - ends the stream.
 */
export declare function followThread(control: SessionControl, sessionId: string, recentMessages: number, listener: ThreadListener, signal: AbortSignal): Promise<void>;
/** The wording around each request a call sends into its thread. */
export interface RequestWording {
    /** First line: says where the text came from. Empty omits it. */
    readonly header: string;
    /** Last line: tells the thread how its reply is used. Empty omits it. */
    readonly footer: string;
    /** Add the person's words as recognized, after the request. */
    readonly includeSpokenWords: boolean;
}
/** The wording a call uses when the deployment configures none. */
export declare const DEFAULT_REQUEST: RequestWording;
/**
 * The text of one request as the thread receives it.
 * @param prompt - the request as the speech model worded it.
 * @param spoken - the person's last utterance as recognized, or '' when unknown.
 * @param wording - the configured header, footer and whether to quote the words.
 * @returns the message text.
 */
export declare function requestText(prompt: string, spoken: string, wording: RequestWording): string;
/**
 * Send one spoken request into the thread as a steering message.
 *
 * @param control - the Host's session controller.
 * @param sessionId - the Session the call speaks for.
 * @param prompt - the request as the speech model worded it.
 * @param spoken - the person's last utterance as recognized, or '' when unknown.
 * @param wording - the wording around the request.
 * @param signal - cancels delivery.
 */
export declare function promptThread(control: SessionControl, sessionId: string, prompt: string, spoken: string, wording: RequestWording, signal: AbortSignal): Promise<void>;
export {};
