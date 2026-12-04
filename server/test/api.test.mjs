// API tests that need no database: routing, validation, auth guards, security headers,
// async error handling and the OAuth state check. Flows that need real data live in scripts/verify-*.js.
import { createRequire } from 'node:module'
import { describe, it, expect, beforeAll } from 'vitest'

const require = createRequire(import.meta.url)
const request = require('supertest')
const express = require('express')

let app

beforeAll(() => {
  // Fake OAuth app so the Google routes are active; no request ever reaches Google
  process.env.GOOGLE_CLIENT_ID = 'test-client-id'
  process.env.GOOGLE_CLIENT_SECRET = 'test-client-secret'
  ;({ app } = require('../index.js'))
})

describe('basics', () => {
  it('health check answers', async () => {
    const res = await request(app).get('/api/health')
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ ok: true })
  })

  it('sends security headers', async () => {
    const res = await request(app).get('/api/health')
    expect(res.headers['x-content-type-options']).toBe('nosniff')
    expect(res.headers['x-powered-by']).toBeUndefined()
  })
})

describe('auth guards', () => {
  it.each([
    ['get', '/api/auth/me'],
    ['put', '/api/me/language'],
    ['patch', '/api/me'],
    ['get', '/api/vendor/analytics'],
    ['post', '/api/vendor/products/ai-description'],
    ['get', '/api/admin/analytics'],
  ])('%s %s needs a signed-in user', async (method, path) => {
    const res = await request(app)[method](path).send({})
    expect(res.status).toBe(401)
  })

  it('rejects a forged session cookie', async () => {
    const res = await request(app).get('/api/auth/me').set('Cookie', 'souqna_token=not-a-real-token')
    expect(res.status).toBe(401)
  })
})

describe('input validation', () => {
  it('refuses a too-short new password before touching the database', async () => {
    const res = await request(app).post('/api/auth/reset-password').send({ token: 'a'.repeat(64), password: 'short' })
    expect(res.status).toBe(400)
  })

  it('refuses a registration without a valid email', async () => {
    const res = await request(app).post('/api/auth/register').send({ email: 'nope', password: 'Password123!', name: 'A' })
    expect(res.status).toBe(400)
  })

  it('refuses an invalid contact message', async () => {
    const res = await request(app).post('/api/contact').send({ name: 'A', email: 'bad', message: 'hi' })
    expect(res.status).toBe(400)
  })
})

describe('async errors (Express 4 patch)', () => {
  it('a rejected promise reaches the error handler instead of hanging', async () => {
    const mini = express()
    mini.get('/boom', async () => { throw new Error('boom') })
    mini.use((err, _req, res, _next) => res.status(500).json({ message: err.message }))
    const res = await request(mini).get('/boom').timeout(3000)
    expect(res.status).toBe(500)
    expect(res.body.message).toBe('boom')
  })
})

describe('OAuth state', () => {
  it('starting Google sign-in sets a state cookie that matches the redirect', async () => {
    const res = await request(app).get('/api/auth/google')
    expect(res.status).toBe(302)
    const location = new URL(res.headers.location)
    expect(location.hostname).toBe('accounts.google.com')
    const state = location.searchParams.get('state')
    expect(state).toMatch(/^[0-9a-f]{48}$/)
    const cookie = (res.headers['set-cookie'] || []).find(c => c.startsWith('souqna_oauth_state='))
    expect(cookie).toContain(`souqna_oauth_state=${state}`)
    expect(cookie).toMatch(/HttpOnly/i)
  })

  it('a callback with the wrong state is refused', async () => {
    const res = await request(app)
      .get('/api/auth/google/callback?code=abc&state=forged')
      .set('Cookie', `souqna_oauth_state=${'a'.repeat(48)}`)
    expect(res.status).toBe(302)
    expect(res.headers.location).toContain('/login?error=google')
    expect((res.headers['set-cookie'] || []).some(c => c.startsWith('souqna_token='))).toBe(false)
  })

  it('a callback with no state cookie is refused', async () => {
    const res = await request(app).get('/api/auth/google/callback?code=abc&state=whatever')
    expect(res.status).toBe(302)
    expect(res.headers.location).toContain('/login?error=google')
  })
})

describe('public list cache', () => {
  it('serves the second identical GET from memory and skips errors', async () => {
    const { cachePublic, publicCache } = require('../index.js')
    publicCache.clear()
    let calls = 0
    const mini = express()
    mini.get('/list', cachePublic, (req, res) => { calls += 1; res.json({ n: calls }) })
    mini.get('/broken', cachePublic, (req, res) => { calls += 1; res.status(500).json({ message: 'no' }) })

    const first = await request(mini).get('/list?page=1')
    const second = await request(mini).get('/list?page=1')
    const otherPage = await request(mini).get('/list?page=2')
    expect(first.headers['x-cache']).toBe('MISS')
    expect(second.headers['x-cache']).toBe('HIT')
    expect(second.body).toEqual(first.body)
    expect(otherPage.headers['x-cache']).toBe('MISS')

    const before = calls
    await request(mini).get('/broken')
    await request(mini).get('/broken')
    expect(calls).toBe(before + 2)
    publicCache.clear()
  })

  it('is emptied by a successful change, not by a failed one', async () => {
    const { publicCache } = require('../index.js')
    publicCache.set('/api/products', { at: Date.now(), body: { data: [] } })

    await request(app).post('/api/auth/reset-password').send({})
    expect(publicCache.size).toBe(1)

    const res = await request(app).post('/api/auth/logout')
    expect(res.status).toBe(200)
    expect(publicCache.size).toBe(0)
  })
})

describe('social sign-in flags', () => {
  it('tells the client which providers are configured', async () => {
    const res = await request(app).get('/api/settings/public')
    expect(res.status).toBe(200)
    // beforeAll sets a fake Google app; no Facebook credentials exist in tests
    expect(res.body.data.authProviders).toEqual({ google: true, facebook: false })
  })
})
