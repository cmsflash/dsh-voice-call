# @dsh-external/dsh-voice-call

Voice calls with a [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) thread. A realtime speech model holds the conversation; it cannot do work itself, so it hands every request to the thread the call was started from and reports what the thread writes.

## Install

Not published to npm. Install from GitHub:

```sh
dsh plugin --profile web add github:cmsflash/dsh-voice-call
```

Or link a local checkout, which serves `lib/` directly:

```sh
dsh plugin --profile web add link:/path/to/dsh-voice-call
```

Restart the profile afterwards; host plugins mount at boot. The checkout needs `pnpm install` beside a Harness checkout, as `package.json` links Cordis from `../../deepseek-harness`.

## Use

A handset button sits in the composer, before the model selector. It starts a call with the open thread. A bar below the conversation header shows what the call is doing and what the voice says, with Mute and Hang up; it stays while you open other threads. One call exists per page.

A dropped connection does not end the call. When the call socket closes without a hang-up, or stops answering pings, the Host keeps the speech session and the thread link for `resumeSeconds`, and the page reconnects with the call's id; the bar says "Reconnecting…" meanwhile. A reply the voice was giving, or a result the thread delivered, is spoken once the page is back. When the page becomes visible again it also restarts audio, reopens a microphone the browser ended, and asks again for the screen wake lock, which browsers release whenever a page is hidden. Reconnects of the app's own Host connection do not touch the call.

What you say is sent into the thread as a steering message. Its first line says the speech model worded it, and it ends with your words as recognized. While the thread works, the speech model receives the thread's visible text and the names of the tools it runs, so it can answer "how is it going?". Speaking again while the thread works steers it.

## What it mounts

| Half | Owns |
|---|---|
| Host | the provider key, the provider websocket, the `background_agent` tool, the follow stream of the called Session, the prompts into it |
| Browser | the microphone (echo-cancelled, 24 kHz PCM16), playback, interruption, the call button and bar |

The browser opens one websocket per call at `/dsh-voice-call/socket?session=<id>` and loads its capture worklet from `/dsh-voice-call/capture-worklet.js`. Both need the sign-in the rest of the app needs. A deployment that routes paths one by one, such as a `tailscale serve` path map, must route `/dsh-voice-call` as well.

## Config

| Field | Semantics |
|---|---|
| `provider` | Route a call uses when the browser names none. |
| `providers` | Map of route id to `{ model, apiKeyEnv, apiKey, baseURLEnv, baseURL }`. A route is an OpenAI-realtime-compatible websocket at `<baseURL>/realtime?model=<model>`; `baseURL` includes `/v1`. |
| `providers.<id>.session` | Provider session settings, sent as given in the call's setup message. See [Session settings](#session-settings). |
| `style` | How the voice speaks: tone, length, what to leave out. Default: "Speak briefly and naturally, one or two sentences at a time. Never read out code, tables, diffs or long paths." |
| `request.header` | First line of each request sent into the thread. Empty omits it. |
| `request.footer` | Last line of each request, telling the thread how its reply is used. Empty omits it. |
| `request.includeSpokenWords` | Add your words as recognized after the request. Default `true`. |
| `recentMessages` | How many of the thread's latest messages introduce it to the speech model at call start. |
| `progressChars` | Longest thread message passed to the speech model in one piece; longer ones are cut. |
| `maxCallMinutes` | A call ends itself after this long. |
| `resumeSeconds` | How long a call waits for a page whose connection dropped, such as a phone that locked. `0` ends the call at once. Default 120. |
| `heartbeatSeconds` | How often the Host pings the page; a ping still unanswered at the next one counts as a dropped connection. Default 15. |

The bundled patch routes `xai` (`xai/grok-voice-agent`) and `openai` (`openai/gpt-realtime-2.1`) through the gateway named by `LITELLM_BASE_URL`, with `LITELLM_API_KEY`.

## Session settings

`providers.<id>.session` is passed through, so its keys are the provider's and differ between providers. The plugin does not check them: the provider does, and a refusal is logged on the Host as `voice-call: realtime route <id> reported: …`. Three things cannot be set this way: `type`, `instructions` (use `style`), and the hand-off tool, which is added to any `tools` you list.

```yaml
providers:
  xai:
    model: xai/grok-voice-agent
    apiKeyEnv: LITELLM_API_KEY
    baseURLEnv: LITELLM_BASE_URL
    session:
      voice: eve
      reasoning:
        effort: none
      turn_detection:
        type: server_vad
        silence_duration_ms: 700
      audio:
        output:
          speed: 1.1
        input:
          transcription:
            language_hint: en
            keyterms: [DSH, LiteLLM]
```

| Setting | xAI key | OpenAI key |
|---|---|---|
| Voice | `voice` | `voice` (other names) |
| Speaking speed | `audio.output.speed` (0.7 to 1.5) | not confirmed |
| Thinking before answering | `reasoning.effort` (`high`, `none`) | none |
| Sampling temperature | none | `temperature` (0.6 to 1.2) |
| Silence that ends your turn | `turn_detection.silence_duration_ms` | `turn_detection.silence_duration_ms` |
| Speech sensitivity | `turn_detection.threshold` | `turn_detection.threshold` |
| A model judges the end of turn | none | `turn_detection.type: semantic_vad`, `eagerness` |
| Speaks up after a silence | `turn_detection.idle_timeout_ms` | none found |
| Language you speak | `audio.input.transcription.language_hint` | `input_audio_transcription.language` |
| Terms to recognize | `audio.input.transcription.keyterms` | `input_audio_transcription.prompt` |
| Pronunciations | `replace` | none found |
| Noise reduction | none | `input_audio_noise_reduction.type` |
| Longest spoken reply | none | `max_response_output_tokens` |
| Built-in tools | `tools`: `web_search`, `x_search`, `file_search`, `mcp` | `tools`: functions |

The xAI column is from xAI's voice agent documentation and was exercised against the gateway. The OpenAI column is from OpenAI's published API description of an older realtime generation and is untested.

Not settable: the audio format and sample rate, which the browser half fixes at 24 kHz PCM16.

## Logs

Each call logs at info level under the logger name `voice-call`: its start, every dropped connection and resume, why it ended (hung up, not resumed in time, the provider closed with a code, time limit, thread lost), and what the page noticed: page hidden or visible, microphone muted or ended, audio suspended or interrupted, wake lock released or refused, network offline. Notes from a suspended page arrive when it is back and say how long ago they happened. A profile whose console logger prints only warnings needs `voice-call: 2` under the `logger-console` row's `levels` to show them.

## Data

Call audio goes from the browser to the Host, from the Host to the gateway, and from there to the speech provider. The speech model also receives the thread's title, its latest messages, and what it writes during the call. Nothing about a call is stored by this plugin; the requests it sends into the thread are ordinary messages in that thread's log.

## Known limits

- Audio is relayed through the Host. A direct browser-to-provider connection needs a short-lived token from the provider, which the gateway issues for OpenAI only.
- A locked iPhone suspends a home-screen web app: no microphone, no audio, no network until it is unlocked. The call resumes if that is within `resumeSeconds`; talking through a locked iPhone needs a native app. Chrome on Android normally keeps a page that holds the microphone running, with a "using your microphone" notification, so a call there can continue while locked; this is not yet checked on a device.
- The screen wake lock only stops the screen from turning off by itself; the power button still locks the phone.
- Approvals and questions the thread raises are not spoken; answer them in the thread.
- The speech model words the request. Check the thread when the exact wording matters.

## Development

```sh
pnpm install
pnpm check   # typecheck, build, tests
```

`tests/harness-api.test.mjs` checks every name imported from the Harness against the checkout's built types, because `src/types/dsh.d.ts` declares those modules by hand.
