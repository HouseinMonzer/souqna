// Gemini helper tests: fetch is mocked, no request ever reaches Google.
import { createRequire } from 'node:module'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'

const require = createRequire(import.meta.url)
const { generateText, isGeminiConfigured, GeminiError, resetQuotas, MAX_PROMPT_CHARS } = require('../gemini.js')

const FAKE_KEY = 'test-gemini-key-123'

function okResponse(text) {
  return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) }
}

describe('gemini helper', () => {
  let fetchMock

  beforeEach(() => {
    process.env.GEMINI_API_KEY = FAKE_KEY
    resetQuotas()
    fetchMock = vi.fn(async () => okResponse('hello'))
    vi.stubGlobal('fetch', fetchMock)
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    delete process.env.GEMINI_API_KEY
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('refuses to run without a key', async () => {
    delete process.env.GEMINI_API_KEY
    expect(isGeminiConfigured()).toBe(false)
    await expect(generateText({ userId: 'u1', prompt: 'hi' })).rejects.toMatchObject({ status: 503 })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('sends the key in a header, never in the URL', async () => {
    await expect(generateText({ userId: 'u1', prompt: 'hi' })).resolves.toBe('hello')
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).not.toContain(FAKE_KEY)
    expect(url).not.toContain('key=')
    expect(init.headers['x-goog-api-key']).toBe(FAKE_KEY)
  })

  it('needs a user and rejects oversized prompts', async () => {
    await expect(generateText({ prompt: 'hi' })).rejects.toMatchObject({ status: 401 })
    await expect(generateText({ userId: 'u1', prompt: 'x'.repeat(MAX_PROMPT_CHARS + 1) })).rejects.toMatchObject({ status: 400 })
    await expect(generateText({ userId: 'u1', prompt: '   ' })).rejects.toMatchObject({ status: 400 })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('limits calls per user per minute', async () => {
    for (let i = 0; i < 5; i++) await generateText({ userId: 'u1', prompt: 'hi' })
    await expect(generateText({ userId: 'u1', prompt: 'hi' })).rejects.toMatchObject({ status: 429 })
    // another user is not affected
    await expect(generateText({ userId: 'u2', prompt: 'hi' })).resolves.toBe('hello')
  })

  it('never leaks the key or the upstream error body', async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 400, json: async () => ({ error: { message: `bad key ${FAKE_KEY}` } }) })
    const err = await generateText({ userId: 'u1', prompt: 'hi' }).catch((e) => e)
    expect(err).toBeInstanceOf(GeminiError)
    expect(err.message).not.toContain(FAKE_KEY)
    for (const call of console.error.mock.calls) expect(call.join(' ')).not.toContain(FAKE_KEY)
  })
})
