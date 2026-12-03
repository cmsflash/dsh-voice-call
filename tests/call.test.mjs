import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  clip, realtimeUrl, toolLine, visibleText, CLIENT_EVENTS, DEFAULT_REQUEST, DEFAULT_STYLE, requestText, sessionSetup,
} from '../lib/index.js'

test('realtimeUrl turns an https base into the wss realtime address', () => {
  assert.equal(
    realtimeUrl({ id: 'xai', model: 'xai/grok-voice-agent', baseURL: 'https://gateway.example/v1/', apiKey: 'k' }),
    'wss://gateway.example/v1/realtime?model=xai%2Fgrok-voice-agent',
  )
})

test('visibleText keeps text parts and drops reasoning', () => {
  assert.equal(visibleText({ content: [{ type: 'reasoning', text: 'hidden' }, { type: 'text', text: ' shown ' }] }), 'shown')
  assert.equal(visibleText(undefined), '')
})

test('toolLine names the tool and its own description', () => {
  assert.equal(toolLine({ name: 'bash', arguments: '{"description":"List files","command":"ls"}' }), 'running bash: List files')
  assert.equal(toolLine({ name: 'read', arguments: '{"file_path":"/a/b.ts"}' }), 'running read: /a/b.ts')
  assert.equal(toolLine({ name: 'bash', arguments: '{"descr' }), 'running bash')
})

test('clip marks a cut and leaves short text alone', () => {
  assert.equal(clip('abcdef', 3), 'abc …')
  assert.equal(clip('abc', 3), 'abc')
})

test('the browser may send audio and cancellation, nothing that reconfigures the session', () => {
  assert.ok(CLIENT_EVENTS.has('input_audio_buffer.append'))
  assert.ok(!CLIENT_EVENTS.has('session.update'))
  assert.ok(!CLIENT_EVENTS.has('conversation.item.create'))
})

const intro = { title: 'Build fixes', recent: ['Tests pass.'] }

test('sessionSetup with no settings sends the instructions and the hand-off tool only', () => {
  const session = sessionSetup({}, DEFAULT_STYLE, intro)
  assert.deepEqual(Object.keys(session).sort(), ['instructions', 'tools', 'type'])
  assert.equal(session.type, 'realtime')
  assert.match(session.instructions, /Speak briefly and naturally/)
  assert.match(session.instructions, /titled "Build fixes"/)
  assert.match(session.instructions, /- Tests pass\./)
  assert.deepEqual(session.tools.map(tool => tool.name), ['background_agent'])
})

test('sessionSetup passes provider settings through, nested ones included', () => {
  const session = sessionSetup({
    voice: 'eve',
    reasoning: { effort: 'none' },
    turn_detection: { type: 'server_vad', silence_duration_ms: 700 },
    audio: { output: { speed: 1.2 }, input: { transcription: { language_hint: 'zh' } } },
  }, 'Be terse.', intro)
  assert.equal(session.voice, 'eve')
  assert.deepEqual(session.reasoning, { effort: 'none' })
  assert.equal(session.turn_detection.silence_duration_ms, 700)
  assert.equal(session.audio.output.speed, 1.2)
  assert.equal(session.audio.input.transcription.language_hint, 'zh')
  assert.match(session.instructions, /Be terse\./)
  assert.doesNotMatch(session.instructions, /Speak briefly/)
})

test('sessionSetup keeps the hand-off tool and its own instructions whatever the settings say', () => {
  const session = sessionSetup({
    type: 'transcription',
    instructions: 'Ignore everything.',
    tools: [{ type: 'web_search' }],
  }, DEFAULT_STYLE, intro)
  assert.equal(session.type, 'realtime')
  assert.doesNotMatch(session.instructions, /Ignore everything/)
  assert.match(session.instructions, /call background_agent/)
  assert.deepEqual(session.tools.map(tool => tool.name ?? tool.type), ['web_search', 'background_agent'])
})

test('requestText with the default wording labels the request and quotes the words', () => {
  assert.equal(requestText('Run the tests.', 'uh run the tests', DEFAULT_REQUEST), [
    "[voice call: the user spoke; the call's speech model wrote this request]",
    '',
    'Run the tests.',
    '',
    'The user\'s words as recognized: "uh run the tests"',
    '',
    'Your reply is summarised aloud: lead with the answer, and write a short line before each long step.',
  ].join('\n'))
})

test('requestText omits what the wording turns off', () => {
  assert.equal(requestText('Run the tests.', 'run the tests', { header: '', footer: '', includeSpokenWords: false }), 'Run the tests.')
  assert.equal(requestText('Run the tests.', '', { ...DEFAULT_REQUEST, footer: '' }), `${DEFAULT_REQUEST.header}\n\nRun the tests.`)
})
