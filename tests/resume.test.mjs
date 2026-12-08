import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { test } from 'node:test'
import { WebSocket, WebSocketServer } from 'ws'
import { apply, CALL_GONE_CODE, HANG_UP_CODE, SOCKET_PATH } from '../lib/index.js'

const SESSION = 'session-test'

/** An OpenAI-realtime-shaped provider that records what it receives. */
async function fakeProvider() {
  const server = new WebSocketServer({ port: 0, host: '127.0.0.1' })
  await once(server, 'listening')
  const provider = { server, connections: 0, socket: undefined, received: [], closed: false }
  server.on('connection', (socket) => {
    provider.connections++
    provider.socket = socket
    socket.on('message', data => provider.received.push(JSON.parse(data.toString())))
    socket.on('close', () => { provider.closed = true })
    socket.send(JSON.stringify({ type: 'session.created' }))
  })
  provider.send = event => provider.socket.send(JSON.stringify(event))
  provider.types = () => provider.received.map(event => event.type)
  provider.port = server.address().port
  return provider
}

/** A session controller whose follow stream the test drives. */
function fakeControl() {
  const pushes = []
  let wake
  const control = {
    prompts: [],
    async prompt(request) { control.prompts.push(request) },
    async *follow(_request, signal) {
      yield { type: 'snapshot', cursor: 0, projections: { values: { title: 'Test thread' } }, records: [] }
      let seq = 0
      while (!signal.aborted) {
        if (pushes.length === 0) await new Promise((resolve) => { wake = resolve; signal.addEventListener('abort', resolve, { once: true }) })
        while (pushes.length > 0) yield { type: 'event', event: { ...pushes.shift(), seq: ++seq } }
      }
    },
    emit(event) { pushes.push(event); wake?.() },
  }
  return control
}

async function host(options = {}) {
  const provider = await fakeProvider()
  const control = fakeControl()
  const logs = []
  let upgrade
  const disposers = []
  const ctx = {
    logger: { info: line => logs.push(line), warn: line => logs.push(line) },
    effect(factory) {
      for (const disposer of factory()) disposers.push(disposer)
    },
    webServer: {
      register: () => () => undefined,
      registerUpgrade: (route) => { upgrade = route.handler; return () => undefined },
    },
    sessionController: control,
    credentials: { resolve: async () => undefined },
  }
  apply(ctx, {
    provider: 'fake',
    providers: { fake: { model: 'fake-voice', apiKey: 'k', baseURL: `http://127.0.0.1:${provider.port}/v1` } },
    style: 'Be brief.',
    request: { header: '', footer: '', includeSpokenWords: false },
    recentMessages: 3,
    progressChars: 1500,
    maxCallMinutes: 60,
    resumeSeconds: options.resumeSeconds ?? 30,
    heartbeatSeconds: options.heartbeatSeconds ?? 30,
  })
  const http = createServer()
  http.on('upgrade', (req, socket, head) => upgrade(req, socket, head))
  http.listen(0, '127.0.0.1')
  await once(http, 'listening')
  return {
    provider, control, logs,
    url: query => `ws://127.0.0.1:${http.address().port}${SOCKET_PATH}?session=${SESSION}${query ?? ''}`,
    async close() {
      for (const dispose of disposers.reverse()) dispose()
      http.close()
      provider.server.close()
    },
  }
}

/** A browser socket that collects the Host's events. */
async function browser(url, options) {
  const socket = new WebSocket(url, options)
  const events = []
  const waiters = []
  socket.on('message', (data) => {
    const event = JSON.parse(data.toString())
    events.push(event)
    for (const waiter of [...waiters]) waiter()
  })
  socket.next = type => new Promise((resolve) => {
    const check = () => {
      const found = events.find(event => event.type === type && !event.seen)
      if (found === undefined) return
      found.seen = true
      waiters.splice(waiters.indexOf(check), 1)
      resolve(found)
    }
    waiters.push(check)
    check()
  })
  socket.events = events
  await once(socket, 'open')
  return socket
}

const until = async (condition, what) => {
  for (let i = 0; i < 200; i++) {
    if (condition()) return
    await new Promise(resolve => setTimeout(resolve, 10))
  }
  assert.fail(`timed out waiting for ${what}`)
}

test('a browser that drops comes back to the same call', async () => {
  const h = await host()
  try {
    const first = await browser(h.url())
    const ready = await first.next('call.ready')
    assert.equal(ready.resumed, false)
    assert.equal(ready.title, 'Test thread')
    assert.equal(ready.resumeMs, 30_000)
    first.terminate()
    await until(() => h.logs.some(line => line.includes("browser's connection dropped (code 1006)")), 'the drop')
    assert.equal(h.provider.closed, false)

    const second = await browser(h.url(`&resume=${ready.callId}`))
    const again = await second.next('call.ready')
    assert.equal(again.resumed, true)
    assert.equal(again.callId, ready.callId)
    assert.equal(h.provider.connections, 1)
    assert.ok(h.logs.some(line => /resumed \d+ s after the browser dropped/.test(line)))

    second.send(JSON.stringify({ type: 'input_audio_buffer.append', audio: 'AAAA' }))
    await until(() => h.provider.types().includes('input_audio_buffer.append'), 'audio after the resume')
    second.close(HANG_UP_CODE)
    await until(() => h.provider.closed, 'the provider socket to close')
    assert.ok(h.logs.some(line => line.endsWith(': hung up')))
  } finally {
    await h.close()
  }
})

test('a hang-up ends the call at once', async () => {
  const h = await host()
  try {
    const socket = await browser(h.url())
    await socket.next('call.ready')
    socket.close(HANG_UP_CODE)
    await until(() => h.provider.closed, 'the provider socket to close')
  } finally {
    await h.close()
  }
})

test('a call nobody resumes ends, and a late resume is told so', async () => {
  const h = await host({ resumeSeconds: 1 })
  try {
    const first = await browser(h.url())
    const { callId } = await first.next('call.ready')
    first.terminate()
    await until(() => h.provider.closed, 'the provider socket to close')
    assert.ok(h.logs.some(line => line.endsWith('the browser did not come back within 1 s')))

    const late = await browser(h.url(`&resume=${callId}`))
    const error = await late.next('call.error')
    assert.equal(error.message, 'The call has ended.')
    const [code] = await once(late, 'close')
    assert.equal(code, CALL_GONE_CODE)
  } finally {
    await h.close()
  }
})

test('a resume must name the call\'s own thread', async () => {
  const h = await host()
  try {
    const first = await browser(h.url())
    const { callId } = await first.next('call.ready')
    const other = new WebSocket(h.url(`&resume=${callId}`).replace(SESSION, 'session-other'))
    const [code] = await once(other, 'close')
    assert.equal(code, CALL_GONE_CODE)
    assert.equal(h.provider.closed, false)
    first.close(HANG_UP_CODE)
  } finally {
    await h.close()
  }
})

test('the thread\'s result waits to be spoken until the browser is back', async () => {
  const h = await host()
  try {
    const first = await browser(h.url())
    const { callId } = await first.next('call.ready')
    h.provider.send({ type: 'response.function_call_arguments.done', name: 'background_agent', call_id: 'c1', arguments: '{"prompt":"run the tests"}' })
    await first.next('call.delegated')
    first.terminate()
    await until(() => h.logs.some(line => line.includes('dropped')), 'the drop')
    h.control.emit({ type: 'turn/end', data: { reason: { kind: 'completed' } } })
    await until(() => h.provider.received.some(event => event.item?.type === 'function_call_output'), 'the tool output')
    assert.ok(!h.provider.types().includes('response.create'))

    const second = await browser(h.url(`&resume=${callId}`))
    await second.next('call.ready')
    await until(() => h.provider.types().includes('response.create'), 'the owed response')
    second.close(HANG_UP_CODE)
  } finally {
    await h.close()
  }
})

test('a reply cut off by a drop is cancelled, then spoken again on resume', async () => {
  const h = await host()
  try {
    const first = await browser(h.url())
    const { callId } = await first.next('call.ready')
    h.provider.send({ type: 'response.created' })
    await first.next('response.created')
    first.terminate()
    await until(() => h.provider.types().includes('response.cancel'), 'the cancel')
    assert.ok(h.provider.types().includes('input_audio_buffer.clear'))
    h.provider.send({ type: 'response.done' })

    const second = await browser(h.url(`&resume=${callId}`))
    await second.next('call.ready')
    await until(() => h.provider.types().includes('response.create'), 'the reply again')
    second.close(HANG_UP_CODE)
  } finally {
    await h.close()
  }
})

test('a browser that stops answering pings counts as dropped, and the call is held', async () => {
  const h = await host({ heartbeatSeconds: 1 })
  try {
    const silent = await browser(h.url(), { autoPong: false })
    const { callId } = await silent.next('call.ready')
    await until(() => h.logs.some(line => line.includes('stopped answering pings')), 'the heartbeat to give up')
    await until(() => h.logs.some(line => line.includes('dropped (code 1006)')), 'the drop')
    assert.equal(h.provider.closed, false)
    const back = await browser(h.url(`&resume=${callId}`))
    assert.equal((await back.next('call.ready')).resumed, true)
    back.close(HANG_UP_CODE)
  } finally {
    await h.close()
  }
})

test('a resume while the old connection still looks open replaces it', async () => {
  const h = await host()
  try {
    const first = await browser(h.url())
    const { callId } = await first.next('call.ready')
    const second = await browser(h.url(`&resume=${callId}`))
    assert.equal((await second.next('call.ready')).resumed, true)
    const [code] = await once(first, 'close')
    assert.equal(code, 4000)
    assert.equal(h.provider.closed, false)
    second.close(HANG_UP_CODE)
    await until(() => h.provider.closed, 'the provider socket to close')
  } finally {
    await h.close()
  }
})

test('pings are answered and the page\'s notes reach the Host log, but not the provider', async () => {
  const h = await host()
  try {
    const socket = await browser(h.url())
    await socket.next('call.ready')
    socket.send(JSON.stringify({ type: 'call.ping' }))
    await socket.next('call.pong')
    socket.send(JSON.stringify({ type: 'call.note', what: 'page hidden', at: Date.now() - 40_000 }))
    await until(() => h.logs.some(line => line.endsWith('browser: page hidden (40 s ago)')), 'the note')
    assert.ok(!h.provider.types().some(type => type.startsWith('call.')))
    socket.close(HANG_UP_CODE)
  } finally {
    await h.close()
  }
})
