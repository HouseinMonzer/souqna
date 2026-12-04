// End-to-end check of account features: password reset, profile, email language, password change, reviews, vendor analytics.
// Usage: node scripts/verify-account-flow.js
// Starts its own API on port 4103 and creates throwaway users/products, all deleted at the end.
require('dotenv').config({ path: '.env.local' })
require('dotenv').config()

const crypto = require('crypto')
const { spawn } = require('child_process')
const bcrypt = require('bcrypt')
const { PrismaClient } = require('@prisma/client')

const PORT = 4103
const baseUrl = `http://localhost:${PORT}`
const stamp = Date.now()
const password = 'Password123!'
const customerEmail = `accountcheck-buyer-${stamp}@souqna.test`
const vendorEmail = `accountcheck-seller-${stamp}@souqna.test`
const prisma = new PrismaClient()

const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

async function request(path, { cookie, lang, ...options } = {}) {
  const started = Date.now()
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    signal: AbortSignal.timeout(30_000),
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...(lang ? { 'X-Lang': lang } : {}),
    },
  })
  const body = await response.json().catch(() => null)
  if (process.env.VERBOSE) console.log(`    ${options.method || 'GET'} ${path} → ${response.status} (${Date.now() - started}ms)`)
  const token = /souqna_token=([^;]*)/.exec(response.headers.get('set-cookie') || '')?.[1]
  return { status: response.status, body, cookie: token ? `souqna_token=${token}` : null }
}

function expect(condition, message, detail) {
  if (!condition) throw new Error(`${message}${detail !== undefined ? `: ${JSON.stringify(detail)}` : ''}`)
  console.log(`  ✓ ${message}`)
}

async function login(email, pass = password) {
  const res = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password: pass }) })
  return res.cookie
}

async function setup() {
  const passwordHash = await bcrypt.hash(password, 10)
  await prisma.user.create({
    data: { email: customerEmail, passwordHash, isVerified: true, profile: { create: { fullName: 'Rana Haddad', role: 'customer' } }, customer: { create: {} } },
  })
  const seller = await prisma.user.create({
    data: {
      email: vendorEmail, passwordHash, isVerified: true,
      profile: { create: { fullName: 'Account Seller', role: 'vendor' } },
      vendor: { create: { storeName: `Account Store ${stamp}`, slug: `account-store-${stamp}`, status: 'active' } },
    },
    include: { vendor: true },
  })
  const product = await prisma.product.create({
    data: {
      vendorId: seller.vendor.id, name: `Account Product ${stamp}`, slug: `account-product-${stamp}`,
      price: 20, stock: 5, status: 'active', approvalStatus: 'approved',
    },
  })
  return { vendorId: seller.vendor.id, productId: product.id }
}

async function cleanup(ids) {
  if (ids?.vendorId) {
    const orders = await prisma.order.findMany({ where: { orderItems: { some: { vendorId: ids.vendorId } } }, select: { id: true } })
    await prisma.order.deleteMany({ where: { id: { in: orders.map(o => o.id) } } })
    await prisma.review.deleteMany({ where: { vendorId: ids.vendorId } })
    await prisma.product.deleteMany({ where: { vendorId: ids.vendorId } })
  }
  await prisma.user.deleteMany({ where: { email: { in: [customerEmail, vendorEmail] } } })
}

async function main() {
  const server = spawn(process.execPath, ['server/index.js'], {
    cwd: process.cwd(), env: { ...process.env, PORT: String(PORT), DISABLE_RATE_LIMIT: '1' }, stdio: ['ignore', 'ignore', 'pipe'],
  })
  server.stderr.on('data', chunk => process.stderr.write(chunk))
  let ids

  try {
    for (let i = 0; i < 40; i += 1) {
      try { if ((await request('/api/health')).status === 200) break } catch {}
      await wait(500)
    }
    ids = await setup()

    // ── Password reset ──
    const unknown = await request('/api/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email: `nobody-${stamp}@souqna.test` }) })
    const known = await request('/api/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email: customerEmail }) })
    expect(unknown.status === 200 && known.status === 200 && unknown.body.message === known.body.message, 'forgot-password answers the same for known and unknown emails')
    const afterForgot = await prisma.user.findUnique({ where: { email: customerEmail } })
    expect(afterForgot.passwordResetToken?.length === 64 && afterForgot.passwordResetExpiry > new Date(), 'a hashed reset token with an expiry is stored')

    // The emailed token is never stored; plant a known one to finish the flow
    const token = crypto.randomBytes(32).toString('hex')
    await prisma.user.update({ where: { email: customerEmail }, data: { passwordResetToken: crypto.createHash('sha256').update(token).digest('hex') } })
    const bad = await request('/api/auth/reset-password', { method: 'POST', body: JSON.stringify({ token: 'x'.repeat(64), password: 'NewPassword456!' }) })
    expect(bad.status === 400, 'a wrong reset token is refused', bad.status)
    const short = await request('/api/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, password: 'short' }) })
    expect(short.status === 400, 'a too-short new password is refused', short.status)
    const reset = await request('/api/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, password: 'NewPassword456!' }) })
    expect(reset.status === 200, 'reset with the right token works', reset.body)
    const cleared = await prisma.user.findUnique({ where: { email: customerEmail } })
    expect(cleared.passwordResetToken === null, 'the reset token is cleared so the link works only once')
    expect(!(await login(customerEmail)), 'the old password no longer works')
    let buyer = await login(customerEmail, 'NewPassword456!')
    expect(Boolean(buyer), 'the new password signs in')

    // ── Profile ──
    const profile = await request('/api/me', { method: 'PATCH', cookie: buyer, body: JSON.stringify({ fullName: 'Rana H.', phone: '+961 70 000 000', address: 'Hamra St', city: 'Beirut' }) })
    expect(profile.status === 200 && profile.body.user.profile.full_name === 'Rana H.' && profile.body.user.customer.city === 'Beirut', 'customer saves name, phone and address', profile.body)
    const me = await request('/api/auth/me', { cookie: buyer })
    expect(me.body.user.customer.address === 'Hamra St' && me.body.user.profile.phone === '+961 70 000 000', 'saved details come back on /api/auth/me')

    // ── Language (emails follow the language the person uses the site in) ──
    const savedLanguage = async () => (await prisma.profile.findFirst({ where: { user: { email: customerEmail } } })).language
    await request('/api/auth/me', { cookie: buyer, lang: 'ar' })
    let language = null
    for (let i = 0; i < 30 && language !== 'ar'; i += 1) { await wait(500); language = await savedLanguage() } // saved without blocking the reply
    expect(language === 'ar', 'the site language is saved on the profile', language)
    const setLang = await request('/api/me/language', { method: 'PUT', cookie: buyer, body: JSON.stringify({ language: 'en' }) })
    expect(setLang.status === 200 && (await savedLanguage()) === 'en', 'switching the language saves it', setLang.body)
    const badLang = await request('/api/me/language', { method: 'PUT', cookie: buyer, body: JSON.stringify({ language: 'fr' }) })
    expect(badLang.status === 400, 'unsupported languages are refused', badLang.status)

    // ── Password change ──
    const wrongCurrent = await request('/api/me/password', { method: 'POST', cookie: buyer, body: JSON.stringify({ currentPassword: 'nope', newPassword: 'Another789!' }) })
    expect(wrongCurrent.status === 400, 'changing the password needs the current one', wrongCurrent.status)
    const changed = await request('/api/me/password', { method: 'POST', cookie: buyer, body: JSON.stringify({ currentPassword: 'NewPassword456!', newPassword: 'Another789!' }) })
    expect(changed.status === 200, 'password change with the right current password works', changed.body)
    const oldSession = await request('/api/auth/me', { cookie: buyer })
    expect(oldSession.status === 401, 'other devices are signed out after a password change', oldSession.status)
    const thisDevice = await request('/api/auth/me', { cookie: changed.cookie })
    expect(Boolean(changed.cookie) && thisDevice.status === 200, 'the device that changed the password stays signed in', thisDevice.status)
    buyer = await login(customerEmail, 'Another789!')
    expect(Boolean(buyer), 'the changed password signs in')

    // ── Reviews ──
    const seller = await login(vendorEmail)
    const early = await request(`/api/products/${ids.productId}/reviews`, { method: 'POST', cookie: buyer, body: JSON.stringify({ rating: 5, comment: 'Great' }) })
    expect(early.status === 403, 'cannot review before the product is delivered', early.status)
    const listBefore = await request(`/api/products/${ids.productId}/reviews`, { cookie: buyer })
    expect(listBefore.body.canReview === false && listBefore.body.summary.count === 0, 'review list says the buyer cannot review yet', listBefore.body)

    const shipping = { shipping_name: 'Rana', shipping_address: 'Hamra St', shipping_city: 'Beirut', shipping_phone: '+96170000000', payment_method: 'cash_delivery' }
    const placed = await request('/api/orders', { method: 'POST', cookie: buyer, body: JSON.stringify({ cartItems: [{ product_id: ids.productId, quantity: 2 }], shippingInfo: shipping }) })
    expect(placed.status === 201, 'buyer orders the product', placed.body)
    const itemId = placed.body.data.order_items[0].id

    const analyticsOpen = await request('/api/vendor/analytics', { cookie: seller })
    expect(analyticsOpen.status === 200 && analyticsOpen.body.data.pendingItems === 1 && analyticsOpen.body.data.openRevenue === 40, 'vendor analytics shows the new order as open', analyticsOpen.body.data)

    for (const status of ['confirmed', 'shipped', 'delivered']) {
      const res = await request(`/api/vendor/orders/${itemId}/status`, { method: 'PATCH', cookie: seller, body: JSON.stringify({ status }) })
      if (res.status !== 200) throw new Error(`could not mark ${status}: ${JSON.stringify(res.body)}`)
    }

    const review = await request(`/api/products/${ids.productId}/reviews`, { method: 'POST', cookie: buyer, body: JSON.stringify({ rating: 4, comment: 'Good <b>quality</b>' }) })
    expect(review.status === 201 && review.body.data.rating === 4, 'buyer reviews after delivery', review.body)
    expect(!/<b>/.test(review.body.data.comment || ''), 'HTML in the review is stripped', review.body.data.comment)
    expect(review.body.data.author === 'Rana H.', 'review shows a short author name', review.body.data.author)
    const again = await request(`/api/products/${ids.productId}/reviews`, { method: 'POST', cookie: buyer, body: JSON.stringify({ rating: 2 }) })
    expect(again.status === 201, 'reviewing again updates the same review')
    const product = await prisma.product.findUnique({ where: { id: ids.productId } })
    const vendor = await prisma.vendor.findUnique({ where: { id: ids.vendorId } })
    expect(product.rating === 2 && product.totalReviews === 1, 'product rating and count are updated', { rating: product.rating, total: product.totalReviews })
    expect(vendor.rating === 2 && vendor.totalReviews === 1, 'store rating and count are updated', { rating: vendor.rating, total: vendor.totalReviews })
    const list = await request(`/api/products/${ids.productId}/reviews`, { cookie: buyer })
    expect(list.body.summary.count === 1 && list.body.mine?.rating === 2 && list.body.summary.distribution['2'] === 1, 'review list returns summary and the buyer\'s own review', list.body.summary)
    const anon = await request(`/api/products/${ids.productId}/reviews`)
    expect(anon.status === 200 && anon.body.canReview === false && anon.body.mine === null, 'anyone can read reviews without signing in')

    const analytics = await request('/api/vendor/analytics', { cookie: seller })
    expect(analytics.body.data.deliveredRevenue === 40 && analytics.body.data.unitsSold === 2 && analytics.body.data.rating === 2, 'vendor analytics counts the delivered sale and rating', analytics.body.data)
    expect(analytics.body.data.salesByDay.length === 14 && analytics.body.data.topProducts[0]?.id === ids.productId, 'analytics includes 14 days of sales and top products')

    const removed = await request(`/api/products/${ids.productId}/reviews/mine`, { method: 'DELETE', cookie: buyer })
    const afterDelete = await prisma.product.findUnique({ where: { id: ids.productId } })
    expect(removed.status === 200 && afterDelete.totalReviews === 0 && afterDelete.rating === 0, 'deleting the review resets the rating', afterDelete)

    // ── Contact form validation (does not send mail) ──
    const contact = await request('/api/contact', { method: 'POST', body: JSON.stringify({ name: 'A', email: 'bad', message: 'hi' }) })
    expect(contact.status === 400, 'contact form rejects invalid input', contact.status)

    console.log('account flow verified')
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
