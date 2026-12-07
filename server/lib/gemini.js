// Gemini client — server-side only.
//
// Security rules for this module:
// - The key is read from process.env.GEMINI_API_KEY only (.env.local locally,
//   the host's environment variables in production). It must never get a VITE_ prefix and
//   never be sent to the browser.
// - The key travels in the x-goog-api-key header, never in the URL, so it
//   cannot leak through request logs or proxies.
// - The key and Google's raw error bodies are never logged or returned to the
//   caller; callers only see a GeminiError with a safe message.
// - Every call has a timeout, a prompt size cap and an output token cap.
// - Each user has a per-minute and a per-day call quota (in memory), on top
//   of whatever Express rate limiter the route adds.

const { logger } = require('./logger')

const API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models'
const DEFAULT_MODEL = 'gemini-3.5-flash-lite'
const MODEL_NAME_RE = /^[a-z0-9.-]+$/

const TIMEOUT_MS = 20_000
const MAX_PROMPT_CHARS = 4_000
const MAX_OUTPUT_TOKENS = 1_024
const PER_MINUTE = 5
const PER_DAY = 100

class GeminiError extends Error {
  constructor(message, status = 502) {
    super(message)
    this.name = 'GeminiError'
    this.status = status
  }
}

function getKey() {
  const key = process.env.GEMINI_API_KEY
  return typeof key === 'string' && key.trim() ? key.trim() : null
}

function isGeminiConfigured() {
  return getKey() !== null
}

function getModel() {
  const model = process.env.GEMINI_MODEL || DEFAULT_MODEL
  return MODEL_NAME_RE.test(model) ? model : DEFAULT_MODEL
}

// userId -> { minuteStart, minuteCount, dayStart, dayCount }
const usage = new Map()

function checkQuota(userId, now = Date.now()) {
  if (!userId) throw new GeminiError('Please sign in to continue.', 401)
  const u = usage.get(userId) || { minuteStart: now, minuteCount: 0, dayStart: now, dayCount: 0 }
  if (now - u.minuteStart >= 60_000) { u.minuteStart = now; u.minuteCount = 0 }
  if (now - u.dayStart >= 86_400_000) { u.dayStart = now; u.dayCount = 0 }
  if (u.minuteCount >= PER_MINUTE) throw new GeminiError('Too many AI requests. Please wait a minute.', 429)
  if (u.dayCount >= PER_DAY) throw new GeminiError('Daily AI limit reached. Try again tomorrow.', 429)
  u.minuteCount += 1
  u.dayCount += 1
  usage.set(userId, u)
}

function resetQuotas() {
  usage.clear()
}

/**
 * Generates text with Gemini.
 * @param {object} opts
 * @param {string} opts.userId   who is asking (required, used for quotas)
 * @param {string} opts.prompt   user-supplied text (capped at MAX_PROMPT_CHARS)
 * @param {string} [opts.system] fixed instructions written by us, never by the user
 * @param {number} [opts.maxOutputTokens]
 * @returns {Promise<string>}
 */
async function generateText({ userId, prompt, system, maxOutputTokens = MAX_OUTPUT_TOKENS }) {
  const key = getKey()
  if (!key) throw new GeminiError('AI features are not available right now.', 503)

  if (typeof prompt !== 'string' || !prompt.trim()) throw new GeminiError('Prompt is required.', 400)
  if (prompt.length > MAX_PROMPT_CHARS) throw new GeminiError(`Prompt is too long (max ${MAX_PROMPT_CHARS} characters).`, 400)

  checkQuota(userId)

  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { maxOutputTokens: Math.min(Math.max(1, maxOutputTokens | 0), MAX_OUTPUT_TOKENS) },
  }
  if (system) body.systemInstruction = { parts: [{ text: String(system) }] }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  let res
  try {
    res = await fetch(`${API_BASE}/${getModel()}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(body),
      signal: controller.signal,
    })
  } catch (err) {
    if (err?.name === 'AbortError') throw new GeminiError('The AI service took too long. Please try again.', 504)
    throw new GeminiError('Could not reach the AI service.', 502)
  } finally {
    clearTimeout(timer)
  }

  if (!res.ok) {
    // Log only the status — never the key, the prompt or Google's error body.
    logger.error({ status: res.status }, 'gemini request failed')
    if (res.status === 429) throw new GeminiError('The AI service is busy. Please try again shortly.', 503)
    throw new GeminiError('The AI service could not answer this request.', 502)
  }

  const data = await res.json().catch(() => null)
  const candidate = data?.candidates?.[0]
  const text = (candidate?.content?.parts || [])
    .map((p) => (typeof p?.text === 'string' ? p.text : ''))
    .join('')
    .trim()
  if (!text) {
    if (data?.promptFeedback?.blockReason || candidate?.finishReason === 'SAFETY') {
      throw new GeminiError('This request was blocked by the AI safety filter.', 422)
    }
    throw new GeminiError('The AI service returned an empty answer.', 502)
  }
  return text
}

module.exports = {
  generateText,
  isGeminiConfigured,
  GeminiError,
  resetQuotas,
  MAX_PROMPT_CHARS,
}
