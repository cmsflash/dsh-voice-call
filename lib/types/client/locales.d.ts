/** `voiceCall` namespace dictionaries. */
/** Simplified Chinese dictionary (the key-set source of truth). */
export declare const zh: {
    'action.call': string;
    'action.hangUp': string;
    'action.mute': string;
    'action.unmute': string;
    'state.connecting': string;
    'state.reconnecting': string;
    'state.listening': string;
    'state.hearing': string;
    'state.thinking': string;
    'state.speaking': string;
    'state.threadWorking': string;
    'error.microphone': string;
    'error.connection': string;
};
/** The voiceCall namespace key union. */
export type VoiceCallKey = keyof typeof zh;
declare module '@deepseek-ai/dsh-client-ui-slots' {
    interface LocaleNamespaceMap {
        /** The call controls' copy. */
        voiceCall: VoiceCallKey;
    }
}
/** English dictionary, checked complete against the zh key set. */
export declare const en: {
    'action.call': string;
    'action.hangUp': string;
    'action.mute': string;
    'action.unmute': string;
    'state.connecting': string;
    'state.reconnecting': string;
    'state.listening': string;
    'state.hearing': string;
    'state.thinking': string;
    'state.speaking': string;
    'state.threadWorking': string;
    'error.microphone': string;
    'error.connection': string;
};
