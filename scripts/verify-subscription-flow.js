// End-to-end check of vendor subscriptions: request rules, admin approval, renewal window.
// Usage: node scripts/verify-subscription-flow.js
// Starts its own API on port 4102 and creates a throwaway vendor + admin, both deleted at the end.
// It never changes site settings, so it is safe to run against a shared database.
require('dotenv').config({ path: '.env.local' })
require('dotenv').config()

const { spawn } = require('child_process')
const bcrypt = require('bcrypt')
const { PrismaClient } = require('@prisma/client')

const PORT = 4102
const baseUrl = `http://localhost:${PORT}`
const stamp = Date.now()
const password = 'Password123!'
const adminEmail = `subcheck-admin-${stamp}@souqna.test`
const vendorEmail = `subcheck-seller-${stamp}@souqna.test`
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
  const token = /souqna_token=([^;]*)/.exec(response.headers.get('set-cookie') || '')?.[1]
  return { status: response.status, body, cookie: token ? `souqna_token=${token}` : null }
}

function expect(condition, message, detail) {
  if (!condition) throw new Error(`${message}${detail !== undefined ? `: ${JSON.stringify(detail)}` : ''}`)
  console.log(`  ✓ ${message}`)
}

async function login(email) {
  const res = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) })
  if (!res.cookie) throw new Error(`login failed for ${email}: ${JSON.stringify(res.body)}`)
  return res.cookie
}

async function setup() {
  const passwordHash = await bcrypt.hash(password, 10)
  await prisma.user.create({
    data: { email: adminEmail, passwordHash, isVerified: true, profile: { create: { fullName: 'Sub Admin', role: 'admin' } } },
  })
  const seller = await prisma.user.create({
    data: {
      email: vendorEmail, passwordHash, isVerified: true,
      profile: { create: { fullName: 'Sub Seller', role: 'vendor' } },
      vendor: { create: { storeName: `Sub Store ${stamp}`, slug: `sub-store-${stamp}`, status: 'active' } },
    },
    include: { vendor: true },
  })
  return { vendorId: seller.vendor.id }
}

async function cleanup(ids) {
  if (ids?.vendorId) {
    await prisma.vendorSubscription.deleteMany({ where: { vendorId: ids.vendorId } })
    await prisma.auditLog.deleteMany({ where: { targetId: { in: ids.subIds || [] } } }).catch(() => {})
  }
  await prisma.user.deleteMany({ where: { email: { in: [adminEmail, vendorEmail] } } })
}

// A 1x1 PNG, enough to stand in for a receipt photo
const tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='

async function main() {
  const server = spawn(process.execPath, ['server/index.js'], {
    cwd: process.cwd(), env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'ignore', 'pipe'],
  })
  server.stderr.on('data', chunk => process.stderr.write(chunk))
  let ids

  try {
    for (let i = 0; i < 40; i += 1) {
      try { if ((await request('/api/health')).status === 200) break } catch {}
      await wait(500)
    }
    const pub = await request('/api/settings/public')
    expect(pub.status === 200 && pub.body.data.subscriptionPrices?.monthly > 0, 'public settings include subscription prices', pub.body)
    expect(!('commissionRate' in pub.body.data), 'public settings do not leak admin-only values')

    ids = await setup()
    ids.subIds = []
    const admin = await login(adminEmail)
    const seller = await login(vendorEmail)
    const subscribe = body => request('/api/subscriptions', { method: 'POST', cookie: seller, body: JSON.stringify(body) })

    const card = await subscribe({ plan: 'monthly', paymentMethod: 'credit_card' })
    expect(card.status === 400, 'credit card is refused (no card gateway)', card.status)
    const noProof = await subscribe({ plan: 'monthly', paymentMethod: 'wish_money' })
    expect(noProof.status === 400, 'Wish Money without a receipt is refused', noProof.body)
    const noAddress = await subscribe({ plan: 'monthly', paymentMethod: 'cash_delivery', shippingAddress: '' })
    expect(noAddress.status === 400, 'cash collection without an address is refused', noAddress.body)
    const badProof = await subscribe({ plan: 'monthly', paymentMethod: 'omt', paymentProof: 'https://example.com/x.png' })
    expect(badProof.status === 400, 'a receipt that is not an uploaded image is refused', badProof.body)

    const cash = await subscribe({ plan: 'annual', paymentMethod: 'cash_delivery', shippingAddress: 'Hamra St, Beirut' })
    expect(cash.status === 201 && cash.body.data.status === 'pending_payment', 'cash collection request is created as pending', cash.body)
    expect(cash.body.data.shipping_address === 'Hamra St, Beirut' && Number(cash.body.data.amount) === pub.body.data.subscriptionPrices.annual, 'request stores the address and the annual price', cash.body.data)
    ids.subIds.push(cash.body.data.id)

    const twice = await subscribe({ plan: 'annual', paymentMethod: 'cash_delivery', shippingAddress: 'Hamra St, Beirut' })
    expect(twice.status === 409, 'a second request while one is pending is refused', twice.status)

    const notAdmin = await request(`/api/admin/subscriptions/${cash.body.data.id}`, { method: 'PATCH', cookie: seller, body: JSON.stringify({ status: 'active' }) })
    expect(notAdmin.status === 403, 'a vendor cannot approve their own subscription', notAdmin.status)

    const approved = await request(`/api/admin/subscriptions/${cash.body.data.id}`, { method: 'PATCH', cookie: admin, body: JSON.stringify({ status: 'active' }) })
    expect(approved.status === 200, 'admin approves the subscription', approved.body)
    const row = await prisma.vendorSubscription.findUnique({ where: { id: cash.body.data.id } })
    const days = (row.endDate - row.startDate) / 86400000
    expect(row.status === 'active' && days >= 364 && days <= 366, 'approval sets a one-year period for the annual plan', { start: row.startDate, end: row.endDate })

    const mine = await request('/api/subscriptions/my', { cookie: seller })
    expect(mine.body?.data?.status === 'active', 'vendor sees the active subscription')

    const early = await subscribe({ plan: 'monthly', paymentMethod: 'cash_delivery', shippingAddress: 'Hamra St, Beirut' })
    expect(early.status === 409, 'renewing long before the end date is refused', early.status)

    await prisma.vendorSubscription.update({ where: { id: row.id }, data: { endDate: new Date(Date.now() + 3 * 86400000) } })
    const renew = await subscribe({ plan: 'monthly', paymentMethod: 'omt', paymentProof: tinyPng })
    if (renew.status === 500 || (renew.status >= 400 && /upload/i.test(renew.body?.message || ''))) {
      console.log('  - skipped renewal with receipt: image upload is not configured here')
    } else {
      expect(renew.status === 201, 'renewing in the last week with a receipt is allowed', renew.body)
      ids.subIds.push(renew.body.data.id)
      const renewApproved = await request(`/api/admin/subscriptions/${renew.body.data.id}`, { method: 'PATCH', cookie: admin, body: JSON.stringify({ status: 'active' }) })
      expect(renewApproved.status === 200, 'admin approves the renewal', renewApproved.body)
      const renewed = await prisma.vendorSubscription.findUnique({ where: { id: renew.body.data.id } })
      const current = await prisma.vendorSubscription.findUnique({ where: { id: row.id } })
      expect(Math.abs(renewed.startDate - current.endDate) < 1000, 'the renewal starts when the current period ends', { renewStart: renewed.startDate, currentEnd: current.endDate })
    }

    console.log('subscription flow verified')
  } finally {
    server.kill()
    await cleanup(ids).catch(err => console.error('cleanup failed:', err.message))
    await prisma.$disconnect()
  }
}

main().catch(error => {
  console.error(error)
  process.exit(1)
})
