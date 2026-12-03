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
| `recentMessages` | How many of the thread's latest messages introduce it to the speech model at call start. |
| `progressChars` | Longest thread message passed to the speech model in one piece; longer ones are cut. |
| `maxCallMinutes` | A call ends itself after this long. |

The bundled patch routes `xai` (`xai/grok-voice-agent`) and `openai` (`openai/gpt-realtime-2.1`) through the gateway named by `LITELLM_BASE_URL`, with `LITELLM_API_KEY`.

## Data

Call audio goes from the browser to the Host, from the Host to the gateway, and from there to the speech provider. The speech model also receives the thread's title, its latest messages, and what it writes during the call. Nothing about a call is stored by this plugin; the requests it sends into the thread are ordinary messages in that thread's log.

## Known limits

- Audio is relayed through the Host. A direct browser-to-provider connection needs a short-lived token from the provider, which the gateway issues for OpenAI only.
- A browser keeps the microphone only while the page is in the foreground on phones; the call asks the screen to stay on.
- Approvals and questions the thread raises are not spoken; answer them in the thread.
- The speech model words the request. Check the thread when the exact wording matters.

## Development

```sh
pnpm install
pnpm check   # typecheck, build, tests
```

`tests/harness-api.test.mjs` checks every name imported from the Harness against the checkout's built types, because `src/types/dsh.d.ts` declares those modules by hand.
