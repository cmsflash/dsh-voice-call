/**
 * The browser's side of a call: microphone capture, playback, and the socket
 * to the Host half. One controller serves the whole page, so a call survives
 * switching threads and only one call exists at a time.
 * @module @dsh-external/dsh-voice-call/client/controller
 */
/** What the call is doing, as the controls show it. */
export type CallStatus = 'idle' | 'connecting' | 'listening' | 'hearing' | 'thinking' | 'speaking';
/** The observable state of the page's one call. */
export interface CallView {
    readonly status: CallStatus;
    /** The Session the call speaks for; null while idle. */
    readonly sessionId: string | null;
    readonly title: string;
    readonly muted: boolean;
    /** The thread has a turn running. */
    readonly threadWorking: boolean;
    /** What the voice is saying, or said last. */
    readonly caption: string;
    /** Why the last call ended abnormally; cleared by the next call. */
    readonly error: 'microphone' | 'connection' | null;
}
/** The page's call. Implements the slot framework's observable contract. */
export declare class CallController {
    private view;
    private readonly listeners;
    private socket;
    private context;
    private microphone;
    private wakeLock;
    private readonly playing;
    private playHead;
    private captionOpen;
    getSnapshot: () => CallView;
    subscribe: (listener: () => void) => (() => void);
    private set;
    /** Start a call with `sessionId`, or hang up when that call is already up. */
    toggle: (sessionId: string) => void;
    setMuted: (muted: boolean) => void;
    hangUp: () => void;
    private start;
    private receive;
    private play;
    /** Stop everything queued for playback: the person started speaking. */
    private hush;
    private end;
    dispose(): void;
}
