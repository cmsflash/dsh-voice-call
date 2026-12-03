import assert from 'node:assert/strict'
import { test } from 'node:test'
import { clip, realtimeUrl, toolLine, visibleText, CLIENT_EVENTS } from '../lib/index.js'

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
