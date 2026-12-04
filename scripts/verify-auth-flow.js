// End-to-end check of the email/password auth flow against a real database.
// Usage: node scripts/verify-auth-flow.js
// Starts its own API on port 4100, creates a throwaway user, and deletes it at the end.
require('dotenv').config({ path: '.env.local' })
require('dotenv').config()

const { spawn } = require('child_process')
const { PrismaClient } = require('@prisma/client')

const PORT = 4100
const baseUrl = `http://localhost:${PORT}`
const email = `authcheck-${Date.now()}@souqna.test`
const password = 'Password123!'
const prisma = new PrismaClient()

const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

async function request(path, { cookie, ...options } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
  })
  const body = await response.json().catch(() => null)
  const setCookie = response.headers.get('set-cookie') || ''
  const token = /souqna_token=([^;]*)/.exec(setCookie)?.[1]
  return { status: response.status, body, cookie: token ? `souqna_token=${token}` : null }
}

function expect(condition, message, detail) {
  if (!condition) throw new Error(`${message}${detail ? `: ${JSON.stringify(detail)}` : ''}`)
  console.log(`  ✓ ${message}`)
}

async function waitForServer() {
  for (let i = 0; i < 40; i += 1) {
    try {
      const { status } = await request('/api/health')
      if (status === 200) return
    } catch {}
    await wait(500)
  }
  throw new Error('Server did not become ready')
}

async function main() {
  const server = spawn(process.execPath, ['server/index.js'], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(PORT) },
    stdio: ['ignore', 'ignore', 'pipe'],
  })
  server.stderr.on('data', chunk => process.stderr.write(chunk))

  try {
    await waitForServer()

    const registered = await request('/api/auth/register', { method: 'POST', body: JSON.stringify({ name: 'Auth Check', email, password }) })
    expect(registered.status === 201 && registered.body?.needsVerification, 'register returns 201 and asks for verification', registered.body)

    const duplicate = await request('/api/auth/register', { method: 'POST', body: JSON.stringify({ name: 'Auth Check', email, password }) })
    expect(duplicate.status === 409, 'duplicate email is rejected (409)', duplicate.status)

    const unverified = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) })
    expect(unverified.status === 403 && unverified.body?.needsVerification, 'login before verifying is blocked (403)', unverified.body)

    const wrong = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password: 'WrongPassword123!' }) })
    expect(wrong.status === 401, 'wrong password is rejected (401)', wrong.status)

    const user = await prisma.user.findUnique({ where: { email } })
    const verified = await request(`/api/auth/verify-email?token=${user.emailVerificationToken}`)
    expect(verified.status === 200 && verified.cookie, 'verify-email signs the user in', verified.body)

    const login = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) })
    expect(login.status === 200 && login.cookie && !login.body?.user?.passwordHash, 'login sets an httpOnly cookie and hides the hash', login.body)

    const me = await request('/api/auth/me', { cookie: login.cookie })
    expect(me.status === 200 && me.body?.user?.email === email, '/api/auth/me returns the user', me.body)

    const tampered = await request('/api/auth/me', { cookie: 'souqna_token=invalid.token.value' })
    expect(tampered.status === 401, 'tampered cookie is rejected (401)', tampered.status)

    const anonymous = await request('/api/auth/me')
    expect(anonymous.status === 401, 'no cookie means not signed in (401)', anonymous.status)

    console.log('auth flow verified')
  } finally {
    server.kill()
    await prisma.user.deleteMany({ where: { email } }).catch(() => {})
    await prisma.$disconnect()
  }
}

main().catch(error => {
  console.error(error)
  process.exit(1)
})
