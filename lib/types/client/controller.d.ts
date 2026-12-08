/**
 * The browser's side of a call: microphone capture, playback, and the socket
 * to the Host half. One controller serves the whole page, so a call survives
 * switching threads and only one call exists at a time.
 *
 * A phone can suspend the page, end the microphone or stop audio when it locks
 * or leaves the app. The call socket dropping is therefore not the end of the
 * call: the controller reconnects with the call's id while the Host holds the
 * call, and restores the microphone, audio and screen wake lock when the page
 * is visible again. What it saw is sent to the Host log as `call.note`.
 * @module @dsh-external/dsh-voice-call/client/controller
 */
/** What the call is doing, as the controls show it. */
export type CallStatus = 'idle' | 'connecting' | 'reconnecting' | 'listening' | 'hearing' | 'thinking' | 'speaking';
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
    /** The Host has sent `call.ready` on the current socket. */
    private socketReady;
    private context;
    private capture;
    private microphone;
    private source;
    private wakeLock;
    private readonly playing;
    private playHead;
    private captionOpen;
    /** Set by the Host's first `call.ready`; a socket that drops after it can resume. */
    private callId;
    private resumeMs;
    private resumeDeadline;
    private retries;
    private retryTimer;
    private pingTimer;
    private wakeCheck;
    private pingSentAt;
    private lastPongAt;
    private notes;
    private unwatchPage;
    getSnapshot: () => CallView;
    subscribe: (listener: () => void) => (() => void);
    private set;
    /** Start a call with `sessionId`, or hang up when that call is already up. */
    toggle: (sessionId: string) => void;
    setMuted: (muted: boolean) => void;
    hangUp: () => void;
    private start;
    private useMicrophone;
    private reopenMicrophone;
    private openSocket;
    /** The call socket closed, or stopped answering, without a hang-up. */
    private dropped;
    private scheduleRetry;
    private retryNow;
    /** Give up on a socket the browser still calls open, and resume on a new one. */
    private abandon;
    private ping;
    /** Record what the page saw; the Host logs it once a call socket is up. */
    private note;
    private flushNotes;
    private requestWakeLock;
    /** The page became visible again: bring back what the phone took away while it was not. */
    private wake;
    private watchPage;
    private receive;
    private play;
    /** Stop everything queued for playback: the person started speaking, or the line dropped. */
    private hush;
    private end;
    dispose(): void;
}
