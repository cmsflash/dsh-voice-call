/** `voiceCall` namespace dictionaries. */

/** Simplified Chinese dictionary (the key-set source of truth). */
export const zh = {
  'action.call': '语音通话',
  'action.hangUp': '挂断',
  'action.mute': '静音',
  'action.unmute': '取消静音',
  'state.connecting': '正在接通…',
  'state.reconnecting': '正在重新连接…',
  'state.listening': '正在聆听',
  'state.hearing': '正在听你说',
  'state.thinking': '正在思考',
  'state.speaking': '正在讲话',
  'state.threadWorking': '线程工作中',
  'error.microphone': '无法使用麦克风',
  'error.connection': '通话已断开',
} satisfies Record<string, string>

/** The voiceCall namespace key union. */
export type VoiceCallKey = keyof typeof zh

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    /** The call controls' copy. */
    voiceCall: VoiceCallKey
  }
}

/** English dictionary, checked complete against the zh key set. */
export const en = {
  'action.call': 'Voice call',
  'action.hangUp': 'Hang up',
  'action.mute': 'Mute',
  'action.unmute': 'Unmute',
  'state.connecting': 'Connecting…',
  'state.reconnecting': 'Reconnecting…',
  'state.listening': 'Listening',
  'state.hearing': 'Hearing you',
  'state.thinking': 'Thinking',
  'state.speaking': 'Speaking',
  'state.threadWorking': 'Thread is working',
  'error.microphone': 'Microphone unavailable',
  'error.connection': 'The call was disconnected',
} satisfies Record<VoiceCallKey, string>
