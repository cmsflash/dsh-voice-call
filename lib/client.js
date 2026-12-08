window.__ModuleLoader__.load({ id: "@dsh-external/dsh-voice-call", factory: (require) => {
var module = { exports: {} }; var exports = module.exports;
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client/index.ts
var index_exports = {};
__export(index_exports, {
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(index_exports);

// src/client/CallBar.tsx
var import_dsh_client_ui_primitives = require("@deepseek-ai/dsh-client-ui-primitives");

// src/client/icons.tsx
var import_jsx_runtime = require("react/jsx-runtime");
function IconPhone() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", { width: "16", height: "16", viewBox: "0 0 16 16", fill: "none", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
    "path",
    {
      d: "M5.3 2.2 3.9 2.5c-.8.2-1.4.9-1.3 1.8.5 4.6 4.5 8.6 9.1 9.1.9.1 1.6-.5 1.8-1.3l.3-1.4a1 1 0 0 0-.6-1.1l-2-.9a1 1 0 0 0-1.1.3l-.7.8a6.3 6.3 0 0 1-3.2-3.2l.8-.7a1 1 0 0 0 .3-1.1l-.9-2a1 1 0 0 0-1.1-.6Z",
      stroke: "currentColor",
      strokeWidth: "1.2",
      strokeLinejoin: "round"
    }
  ) });
}
function IconHangUp() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", { width: "16", height: "16", viewBox: "0 0 16 16", fill: "none", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
    "path",
    {
      d: "M2 9.6c0-.5.2-1 .6-1.3a8.300 8.300 0 0 1 10.800 0c.4.300.6.800.6 1.300v.700a1 1 0 0 1-1.200 1l-1.700-.400a1 1 0 0 1-.8-1V9.200a6.300 6.300 0 0 0-4.600 0v.700a1 1 0 0 1-.8 1l-1.700.400a1 1 0 0 1-1.200-1v-.700Z",
      stroke: "currentColor",
      strokeWidth: "1.2",
      strokeLinejoin: "round"
    }
  ) });
}

// src/client/CallBar.module.css
var css = "/* The bar floats above every column so a call stays visible, and endable,\n   whichever thread is open. It sits below the conversation header, whose\n   title and tabs it would otherwise cover. */\n.bar_s8cevv {\n  position: fixed;\n  top: calc(env(safe-area-inset-top, 0px) + 84px);\n  left: 50%;\n  transform: translateX(-50%);\n  z-index: 1000;\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  max-width: min(560px, calc(100vw - 24px));\n  padding: 6px 6px 6px 14px;\n  border: 1px solid var(--dsw-alias-border-l2);\n  border-radius: 999px;\n  background: var(--dsw-alias-bg-layer-1);\n  box-shadow: var(--dsw-elevation-panel);\n  color: var(--dsw-alias-label-primary);\n  font-size: 13px;\n  line-height: 18px;\n}\n\n.dot_s8cevv {\n  flex: none;\n  width: 8px;\n  height: 8px;\n  border-radius: 50%;\n  background: var(--dsw-alias-state-business-primary);\n}\n\n.dot_s8cevv.live_s8cevv {\n  animation: call-pulse 1.2s ease-in-out infinite;\n}\n\n.text_s8cevv {\n  min-width: 0;\n  display: flex;\n  flex-direction: column;\n}\n\n.state_s8cevv {\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n.caption_s8cevv {\n  color: var(--dsw-alias-label-tertiary);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n.control_s8cevv {\n  flex: none;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 32px;\n  height: 32px;\n  border: none;\n  border-radius: 50%;\n  background: transparent;\n  color: var(--dsw-alias-label-secondary);\n  cursor: pointer;\n}\n\n.control_s8cevv:hover {\n  background: var(--dsw-alias-interactive-bg-hover);\n}\n\n.muted_s8cevv {\n  color: var(--dsw-alias-state-error-primary);\n}\n\n.hangUp_s8cevv {\n  background: var(--dsw-alias-state-error-primary);\n  color: var(--dsw-alias-label-on-color);\n}\n\n.hangUp_s8cevv:hover {\n  background: var(--dsw-alias-state-error-primary);\n  opacity: 0.85;\n}\n\n@keyframes call-pulse {\n  0%, 100% { opacity: 1; }\n  50% { opacity: 0.35; }\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .dot_s8cevv.live_s8cevv {\n    animation: none;\n  }\n}\n";
var tagId = "@dsh-external/dsh-voice-call/CallBar.module.css";
if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId) + "]") === null) {
  const tag = document.createElement("style");
  tag.dataset.plugin = "@dsh-external/dsh-voice-call";
  tag.dataset.pluginCss = tagId;
  tag.textContent = css;
  document.head.appendChild(tag);
}
var CallBar_default = { "bar": "bar_s8cevv", "dot": "dot_s8cevv", "live": "live_s8cevv", "text": "text_s8cevv", "state": "state_s8cevv", "caption": "caption_s8cevv", "control": "control_s8cevv", "muted": "muted_s8cevv", "hangUp": "hangUp_s8cevv" };

// src/client/CallBar.tsx
var import_jsx_runtime2 = require("react/jsx-runtime");
function CallBar({ useCall, setMuted, hangUp, t }) {
  const status = useCall((view) => view.status);
  const title = useCall((view) => view.title);
  const muted = useCall((view) => view.muted);
  const threadWorking = useCall((view) => view.threadWorking);
  const caption = useCall((view) => view.caption);
  if (status === "idle") return null;
  const state = status === "listening" && threadWorking ? t("state.threadWorking") : t(`state.${status}`);
  const muteLabel = muted ? t("action.unmute") : t("action.mute");
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: CallBar_default.bar, role: "status", children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: status === "hearing" || status === "speaking" ? `${CallBar_default.dot} ${CallBar_default.live}` : CallBar_default.dot }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: CallBar_default.text, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: CallBar_default.state, children: title === "" ? state : `${title} \xB7 ${state}` }),
      caption === "" ? null : /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: CallBar_default.caption, children: caption })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_dsh_client_ui_primitives.Tooltip, { label: muteLabel, side: "bottom", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
      "button",
      {
        type: "button",
        className: muted ? `${CallBar_default.control} ${CallBar_default.muted}` : CallBar_default.control,
        "aria-label": muteLabel,
        "aria-pressed": muted,
        onClick: () => {
          setMuted(!muted);
        },
        children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_dsh_client_ui_primitives.IconMicrophoneOutlineRegular, {})
      }
    ) }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_dsh_client_ui_primitives.Tooltip, { label: t("action.hangUp"), side: "bottom", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "button", className: `${CallBar_default.control} ${CallBar_default.hangUp}`, "aria-label": t("action.hangUp"), onClick: hangUp, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(IconHangUp, {}) }) })
  ] });
}

// src/client/CallButton.tsx
var import_dsh_client_ui_primitives2 = require("@deepseek-ai/dsh-client-ui-primitives");

// src/client/CallButton.module.css
var css2 = ".button_iwco8k {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 28px;\n  height: 28px;\n  padding: 6px;\n  border: none;\n  border-radius: 28px;\n  background: transparent;\n  color: var(--dsw-alias-label-secondary);\n  cursor: pointer;\n}\n\n.button_iwco8k:hover {\n  background: var(--dsw-alias-interactive-bg-hover);\n  color: var(--dsw-alias-label-primary);\n}\n\n.active_iwco8k {\n  color: var(--dsw-alias-state-business-primary);\n}\n\n.failed_iwco8k {\n  color: var(--dsw-alias-state-error-primary);\n}\n";
var tagId2 = "@dsh-external/dsh-voice-call/CallButton.module.css";
if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId2) + "]") === null) {
  const tag = document.createElement("style");
  tag.dataset.plugin = "@dsh-external/dsh-voice-call";
  tag.dataset.pluginCss = tagId2;
  tag.textContent = css2;
  document.head.appendChild(tag);
}
var CallButton_default = { "button": "button_iwco8k", "active": "active_iwco8k", "failed": "failed_iwco8k" };

// src/client/CallButton.tsx
var import_jsx_runtime3 = require("react/jsx-runtime");
function CallButton({ sessionId, toggle, useCall, t }) {
  const onCall = useCall((view) => view.sessionId === sessionId);
  const failed = useCall((view) => view.sessionId === null && view.error !== null);
  const label = onCall ? t("action.hangUp") : failed ? t("error.connection") : t("action.call");
  const variant = onCall ? CallButton_default.active : failed ? CallButton_default.failed : void 0;
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_dsh_client_ui_primitives2.Tooltip, { label, side: "top", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
    "button",
    {
      type: "button",
      className: variant === void 0 ? CallButton_default.button : `${CallButton_default.button} ${variant}`,
      "aria-label": label,
      "aria-pressed": onCall,
      onClick: toggle,
      children: onCall ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(IconHangUp, {}) : /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(IconPhone, {})
    }
  ) });
}

// src/protocol.ts
var SOCKET_PATH = "/dsh-voice-call/socket";
var WORKLET_PATH = "/dsh-voice-call/capture-worklet.js";
var SAMPLE_RATE = 24e3;
var HANG_UP_CODE = 1e3;
var CALL_GONE_CODE = 4404;

// src/client/controller.ts
var IDLE = {
  status: "idle",
  sessionId: null,
  title: "",
  muted: false,
  threadWorking: false,
  caption: "",
  error: null
};
var PING_MS = 1e4;
var PING_DEADLINE_MS = 15e3;
var WAKE_PING_DEADLINE_MS = 5e3;
var RETRY_MAX_MS = 4e3;
var MAX_NOTES = 30;
var ABANDONED_CODE = 4001;
function base64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 32768) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 32768));
  }
  return btoa(binary);
}
function openMicrophone() {
  return navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }
  });
}
var CallController = class {
  view = IDLE;
  listeners = /* @__PURE__ */ new Set();
  socket;
  /** The Host has sent `call.ready` on the current socket. */
  socketReady = false;
  context;
  capture;
  microphone;
  source;
  wakeLock;
  playing = /* @__PURE__ */ new Set();
  playHead = 0;
  captionOpen = false;
  /** Set by the Host's first `call.ready`; a socket that drops after it can resume. */
  callId;
  resumeMs = 0;
  resumeDeadline = 0;
  retries = 0;
  retryTimer;
  pingTimer;
  wakeCheck;
  pingSentAt = 0;
  lastPongAt = 0;
  notes = [];
  unwatchPage;
  getSnapshot = () => this.view;
  subscribe = (listener) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  set(patch) {
    const keys = Object.keys(patch);
    if (keys.every((key) => this.view[key] === patch[key])) return;
    this.view = { ...this.view, ...patch };
    for (const listener of this.listeners) listener();
  }
  /** Start a call with `sessionId`, or hang up when that call is already up. */
  toggle = (sessionId) => {
    if (this.view.sessionId === sessionId) this.hangUp();
    else void this.start(sessionId);
  };
  setMuted = (muted) => {
    if (this.view.status !== "idle") this.set({ muted });
  };
  hangUp = () => {
    this.end(null);
  };
  async start(sessionId) {
    this.end(null);
    this.set({ ...IDLE, status: "connecting", sessionId });
    let microphone;
    try {
      microphone = await openMicrophone();
    } catch {
      this.set({ ...IDLE, error: "microphone" });
      return;
    }
    if (this.view.sessionId !== sessionId || this.view.status !== "connecting") {
      for (const track of microphone.getTracks()) track.stop();
      return;
    }
    const context = this.context = new AudioContext({ sampleRate: SAMPLE_RATE });
    try {
      await context.audioWorklet.addModule(WORKLET_PATH);
    } catch {
      for (const track of microphone.getTracks()) track.stop();
      this.end("microphone");
      return;
    }
    if (this.context !== context) {
      for (const track of microphone.getTracks()) track.stop();
      return;
    }
    context.onstatechange = () => {
      this.note(`audio ${context.state}`);
      if (context.state !== "running" && context.state !== "closed" && document.visibilityState === "visible") {
        void context.resume().catch(() => void 0);
      }
    };
    const capture = this.capture = new AudioWorkletNode(context, "dsh-voice-call-capture");
    capture.port.onmessage = ({ data }) => {
      const socket = this.socket;
      if (this.view.muted || !this.socketReady || socket?.readyState !== WebSocket.OPEN) return;
      socket.send(JSON.stringify({ type: "input_audio_buffer.append", audio: base64(data) }));
    };
    this.useMicrophone(microphone);
    this.openSocket(void 0);
    this.pingTimer = setInterval(() => {
      this.ping(PING_DEADLINE_MS);
    }, PING_MS);
    this.unwatchPage = this.watchPage();
    this.requestWakeLock();
  }
  useMicrophone(microphone) {
    const context = this.context;
    const capture = this.capture;
    if (context === void 0 || capture === void 0) return;
    for (const track of this.microphone?.getTracks() ?? []) track.stop();
    this.source?.disconnect();
    this.microphone = microphone;
    for (const track of microphone.getAudioTracks()) {
      track.onmute = () => {
        this.note("microphone muted");
      };
      track.onunmute = () => {
        this.note("microphone unmuted");
      };
      track.onended = () => {
        this.note("microphone ended");
        if (document.visibilityState === "visible") void this.reopenMicrophone();
      };
    }
    const source = this.source = context.createMediaStreamSource(microphone);
    source.connect(capture);
  }
  async reopenMicrophone() {
    const context = this.context;
    let microphone;
    try {
      microphone = await openMicrophone();
    } catch {
      this.note("microphone could not be reopened");
      this.end("microphone");
      return;
    }
    if (this.context !== context) {
      for (const track of microphone.getTracks()) track.stop();
      return;
    }
    this.note("microphone reopened");
    this.useMicrophone(microphone);
  }
  openSocket(resume) {
    const sessionId = this.view.sessionId;
    if (sessionId === null) return;
    const scheme = location.protocol === "https:" ? "wss" : "ws";
    const query = `session=${encodeURIComponent(sessionId)}${resume === void 0 ? "" : `&resume=${encodeURIComponent(resume)}`}`;
    const socket = this.socket = new WebSocket(`${scheme}://${location.host}${SOCKET_PATH}?${query}`);
    this.socketReady = false;
    this.pingSentAt = 0;
    this.lastPongAt = 0;
    socket.onmessage = (message) => {
      if (this.socket === socket) this.receive(JSON.parse(String(message.data)));
    };
    socket.onclose = (event) => {
      if (this.socket !== socket) return;
      this.socket = void 0;
      this.socketReady = false;
      this.dropped(event.code);
    };
  }
  /** The call socket closed, or stopped answering, without a hang-up. */
  dropped(code) {
    if (this.view.status === "idle") return;
    if (this.callId === void 0 || code === HANG_UP_CODE || code === CALL_GONE_CODE || this.resumeMs === 0) {
      this.end("connection");
      return;
    }
    if (this.view.status !== "reconnecting") {
      this.note(`call connection dropped (code ${code})`);
      this.hush();
      this.retries = 0;
      this.resumeDeadline = Date.now() + Math.max(this.resumeMs - 2e3, 0);
      this.set({ status: "reconnecting" });
    }
    this.scheduleRetry();
  }
  scheduleRetry() {
    clearTimeout(this.retryTimer);
    if (Date.now() >= this.resumeDeadline) {
      this.end("connection");
      return;
    }
    const delay = Math.min(500 * 2 ** this.retries, RETRY_MAX_MS);
    this.retries++;
    this.retryTimer = setTimeout(() => {
      this.retryNow();
    }, delay);
  }
  retryNow() {
    clearTimeout(this.retryTimer);
    this.retryTimer = void 0;
    if (this.view.status !== "reconnecting" || this.socket !== void 0 || this.callId === void 0) return;
    if (Date.now() >= this.resumeDeadline) {
      this.end("connection");
      return;
    }
    this.openSocket(this.callId);
  }
  /** Give up on a socket the browser still calls open, and resume on a new one. */
  abandon(reason) {
    const socket = this.socket;
    if (socket === void 0) return;
    this.note(reason);
    this.socket = void 0;
    this.socketReady = false;
    socket.close(ABANDONED_CODE, reason);
    this.dropped(ABANDONED_CODE);
  }
  ping(deadlineMs) {
    const socket = this.socket;
    if (!this.socketReady || socket?.readyState !== WebSocket.OPEN) return;
    const now = Date.now();
    if (this.pingSentAt > this.lastPongAt) {
      if (now - this.pingSentAt > deadlineMs) this.abandon("call connection stopped answering");
      return;
    }
    this.pingSentAt = now;
    socket.send(JSON.stringify({ type: "call.ping" }));
  }
  /** Record what the page saw; the Host logs it once a call socket is up. */
  note(what) {
    if (this.view.status === "idle") return;
    this.notes.push({ type: "call.note", what, at: Date.now() });
    if (this.notes.length > MAX_NOTES) this.notes.splice(0, this.notes.length - MAX_NOTES);
    this.flushNotes();
  }
  flushNotes() {
    const socket = this.socket;
    if (!this.socketReady || socket?.readyState !== WebSocket.OPEN) return;
    for (const note of this.notes) socket.send(JSON.stringify(note));
    this.notes = [];
  }
  requestWakeLock() {
    const wakeLock = navigator.wakeLock;
    if (wakeLock === void 0 || this.wakeLock !== void 0 || document.visibilityState !== "visible") return;
    const context = this.context;
    wakeLock.request("screen").then((lock) => {
      if (this.context !== context || this.wakeLock !== void 0) {
        void lock.release();
        return;
      }
      this.wakeLock = lock;
      lock.addEventListener("release", () => {
        if (this.wakeLock !== lock) return;
        this.wakeLock = void 0;
        this.note("screen wake lock released");
      });
    }, (error) => {
      this.note(`screen wake lock refused: ${String(error)}`);
    });
  }
  /** The page became visible again: bring back what the phone took away while it was not. */
  wake() {
    const context = this.context;
    if (context !== void 0 && context.state !== "running" && context.state !== "closed") {
      void context.resume().catch(() => void 0);
    }
    this.requestWakeLock();
    if (this.microphone?.getAudioTracks().some((track) => track.readyState === "ended") === true) {
      void this.reopenMicrophone();
    }
    if (this.view.status === "reconnecting") {
      this.retries = 0;
      if (this.socket === void 0) this.retryNow();
      return;
    }
    this.lastPongAt = Math.max(this.lastPongAt, this.pingSentAt);
    this.ping(WAKE_PING_DEADLINE_MS);
    clearTimeout(this.wakeCheck);
    this.wakeCheck = setTimeout(() => {
      this.ping(WAKE_PING_DEADLINE_MS);
    }, WAKE_PING_DEADLINE_MS + 500);
  }
  watchPage() {
    const visibility = () => {
      this.note(`page ${document.visibilityState}`);
      if (document.visibilityState === "visible") this.wake();
    };
    const freeze = () => {
      this.note("page frozen");
    };
    const resume = () => {
      this.note("page resumed");
    };
    const touch = () => {
      const context = this.context;
      if (context !== void 0 && context.state !== "running" && context.state !== "closed") void context.resume().catch(() => void 0);
    };
    const network = () => {
      this.note(navigator.onLine ? "network online" : "network offline");
    };
    document.addEventListener("visibilitychange", visibility);
    document.addEventListener("freeze", freeze);
    document.addEventListener("resume", resume);
    document.addEventListener("pointerdown", touch, true);
    window.addEventListener("online", network);
    window.addEventListener("offline", network);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      document.removeEventListener("freeze", freeze);
      document.removeEventListener("resume", resume);
      document.removeEventListener("pointerdown", touch, true);
      window.removeEventListener("online", network);
      window.removeEventListener("offline", network);
    };
  }
  receive(event) {
    switch (event.type) {
      case "call.ready": {
        const resumed = event.resumed === true;
        this.callId = String(event.callId);
        this.resumeMs = typeof event.resumeMs === "number" ? event.resumeMs : 0;
        this.socketReady = true;
        this.retries = 0;
        this.set({ title: String(event.title ?? ""), status: "listening" });
        if (resumed) this.note("call resumed");
        this.flushNotes();
        break;
      }
      case "call.pong":
        this.lastPongAt = Date.now();
        break;
      case "call.thread":
        this.set({ threadWorking: event.working === true });
        break;
      case "call.error":
        this.end("connection");
        break;
      case "input_audio_buffer.speech_started":
        this.hush();
        this.captionOpen = false;
        this.set({ status: "hearing" });
        break;
      case "input_audio_buffer.speech_stopped":
        this.set({ status: "thinking" });
        break;
      case "response.output_audio.delta":
      case "response.audio.delta":
        this.play(String(event.delta));
        this.set({ status: "speaking" });
        break;
      case "response.output_audio_transcript.delta":
      case "response.audio_transcript.delta":
        this.set({ caption: this.captionOpen ? this.view.caption + String(event.delta) : String(event.delta) });
        this.captionOpen = true;
        break;
      case "response.done":
        this.captionOpen = false;
        if (this.playing.size === 0 && this.view.status !== "idle" && this.view.status !== "hearing") {
          this.set({ status: "listening" });
        }
        break;
    }
  }
  play(encoded) {
    const context = this.context;
    if (context === void 0) return;
    const raw = atob(encoded);
    const samples = raw.length >> 1;
    const buffer = context.createBuffer(1, samples, SAMPLE_RATE);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < samples; i++) {
      const value = raw.charCodeAt(2 * i) | raw.charCodeAt(2 * i + 1) << 8;
      channel[i] = (value >= 32768 ? value - 65536 : value) / 32768;
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    this.playHead = Math.max(this.playHead, context.currentTime + 0.05);
    source.start(this.playHead);
    this.playHead += buffer.duration;
    this.playing.add(source);
    source.onended = () => {
      this.playing.delete(source);
      if (this.playing.size === 0 && this.view.status === "speaking") this.set({ status: "listening" });
    };
  }
  /** Stop everything queued for playback: the person started speaking, or the line dropped. */
  hush() {
    for (const source of this.playing) {
      source.onended = null;
      source.stop();
    }
    this.playing.clear();
    this.playHead = 0;
  }
  end(error) {
    const socket = this.socket;
    this.socket = void 0;
    this.socketReady = false;
    this.callId = void 0;
    this.resumeMs = 0;
    this.notes = [];
    clearTimeout(this.retryTimer);
    clearTimeout(this.wakeCheck);
    clearInterval(this.pingTimer);
    this.retryTimer = this.wakeCheck = this.pingTimer = void 0;
    this.unwatchPage?.();
    this.unwatchPage = void 0;
    this.hush();
    for (const track of this.microphone?.getTracks() ?? []) {
      track.onended = null;
      track.stop();
    }
    this.microphone = void 0;
    this.source = void 0;
    this.capture = void 0;
    void this.context?.close();
    this.context = void 0;
    void this.wakeLock?.release();
    this.wakeLock = void 0;
    if (socket !== void 0 && socket.readyState <= WebSocket.OPEN) socket.close(HANG_UP_CODE);
    if (this.view.status !== "idle" || error !== null) this.set({ ...IDLE, error });
  }
  dispose() {
    this.end(null);
    this.listeners.clear();
  }
};

// src/client/locales.ts
var zh = {
  "action.call": "\u8BED\u97F3\u901A\u8BDD",
  "action.hangUp": "\u6302\u65AD",
  "action.mute": "\u9759\u97F3",
  "action.unmute": "\u53D6\u6D88\u9759\u97F3",
  "state.connecting": "\u6B63\u5728\u63A5\u901A\u2026",
  "state.reconnecting": "\u6B63\u5728\u91CD\u65B0\u8FDE\u63A5\u2026",
  "state.listening": "\u6B63\u5728\u8046\u542C",
  "state.hearing": "\u6B63\u5728\u542C\u4F60\u8BF4",
  "state.thinking": "\u6B63\u5728\u601D\u8003",
  "state.speaking": "\u6B63\u5728\u8BB2\u8BDD",
  "state.threadWorking": "\u7EBF\u7A0B\u5DE5\u4F5C\u4E2D",
  "error.microphone": "\u65E0\u6CD5\u4F7F\u7528\u9EA6\u514B\u98CE",
  "error.connection": "\u901A\u8BDD\u5DF2\u65AD\u5F00"
};
var en = {
  "action.call": "Voice call",
  "action.hangUp": "Hang up",
  "action.mute": "Mute",
  "action.unmute": "Unmute",
  "state.connecting": "Connecting\u2026",
  "state.reconnecting": "Reconnecting\u2026",
  "state.listening": "Listening",
  "state.hearing": "Hearing you",
  "state.thinking": "Thinking",
  "state.speaking": "Speaking",
  "state.threadWorking": "Thread is working",
  "error.microphone": "Microphone unavailable",
  "error.connection": "The call was disconnected"
};

// src/client/index.ts
var NS = "voiceCall";
var inject = ["slots", "locale"];
function apply(ctx) {
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), "voice-call: dictionaries");
  const call = new CallController();
  ctx.effect(() => () => {
    call.dispose();
  }, "voice-call: controller");
  ctx.slots.inject("conversation.input.right", () => ctx.slots.register({
    name: "conversation.input.right",
    id: "voice-call",
    order: -10,
    locale: NS,
    inject: (sessionId) => ({
      hooks: { call },
      toggle: () => {
        call.toggle(sessionId);
      }
    })
  }, CallButton));
  const barFace = { hooks: { call }, setMuted: call.setMuted, hangUp: call.hangUp };
  ctx.slots.inject("shell.overlay", () => ctx.slots.register({
    name: "shell.overlay",
    id: "voice-call.bar",
    locale: NS,
    inject: () => barFace
  }, CallBar));
}
return module.exports; } });
//# sourceMappingURL=client.js.map
