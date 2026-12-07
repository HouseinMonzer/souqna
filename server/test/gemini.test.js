// Gemini helper: fetch is mocked, no request ever reaches Google.
process.env.NODE_ENV = 'test'
process.env.DATABASE_URL ||= 'postgresql://unused@localhost/unused'
const { describe, it, beforeEach, afterEach, mock } = require('node:test')
const assert = require('node:assert/strict')
const { generateText, isGeminiConfigured, GeminiError, resetQuotas, MAX_PROMPT_CHARS } = require('../lib/gemini')
const { logger } = require('../lib/logger')

const FAKE_KEY = 'test-gemini-key-123'
const okResponse = text => ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) })

describe('gemini helper', () => {
  let fetchMock
  const realFetch = global.fetch

  beforeEach(() => {
    process.env.GEMINI_API_KEY = FAKE_KEY
    resetQuotas()
    fetchMock = mock.fn(async () => okResponse('hello'))
    global.fetch = fetchMock
  })

  afterEach(() => {
    delete process.env.GEMINI_API_KEY
    global.fetch = realFetch
    mock.restoreAll()
  })

  it('refuses to run without a key', async () => {
    delete process.env.GEMINI_API_KEY
    assert.equal(isGeminiConfigured(), false)
    await assert.rejects(generateText({ userId: 'u1', prompt: 'hi' }), { status: 503 })
    assert.equal(fetchMock.mock.callCount(), 0)
  })

  it('sends the key in a header, never in the URL', async () => {
    assert.equal(await generateText({ userId: 'u1', prompt: 'hi' }), 'hello')
    const [url, init] = fetchMock.mock.calls[0].arguments
    assert.ok(!url.includes(FAKE_KEY))
    assert.ok(!url.includes('key='))
    assert.equal(init.headers['x-goog-api-key'], FAKE_KEY)
  })

  it('needs a user and rejects empty or oversized prompts', async () => {
    await assert.rejects(generateText({ prompt: 'hi' }), { status: 401 })
    await assert.rejects(generateText({ userId: 'u1', prompt: 'x'.repeat(MAX_PROMPT_CHARS + 1) }), { status: 400 })
    await assert.rejects(generateText({ userId: 'u1', prompt: '   ' }), { status: 400 })
    assert.equal(fetchMock.mock.callCount(), 0)
  })

  it('limits calls per user per minute', async () => {
    for (let i = 0; i < 5; i++) await generateText({ userId: 'u1', prompt: 'hi' })
    await assert.rejects(generateText({ userId: 'u1', prompt: 'hi' }), { status: 429 })
    assert.equal(await generateText({ userId: 'u2', prompt: 'hi' }), 'hello')
  })

  it('never leaks the key or the upstream error body', async () => {
    const logged = mock.method(logger, 'error', () => {})
    fetchMock.mock.mockImplementationOnce(async () => ({ ok: false, status: 400, json: async () => ({ error: { message: `bad key ${FAKE_KEY}` } }) }))
    const err = await generateText({ userId: 'u1', prompt: 'hi' }).catch(e => e)
    assert.ok(err instanceof GeminiError)
    assert.ok(!err.message.includes(FAKE_KEY))
    for (const call of logged.mock.calls) assert.ok(!JSON.stringify(call.arguments).includes(FAKE_KEY))
  })
})
