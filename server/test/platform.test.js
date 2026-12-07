const { describe, it, after, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const request = require('supertest')
const { app, prisma, createUser, createProduct, teardown } = require('./helpers')
const { sentMail } = require('../lib/mailer')
const { clearSettingsCache } = require('../lib/settings')
const { setPublicCacheEnabled } = require('../lib/publicCache')

after(teardown)

const DAY_MS = 24 * 60 * 60 * 1000
const tick = () => new Promise(resolve => setTimeout(resolve, 50))
const RECEIPT = 'data:image/png;base64,iVBORw0KGgo='

async function setSettings(data) {
  await prisma.siteSettings.upsert({ where: { id: 'singleton' }, update: data, create: { id: 'singleton', ...data } })
  clearSettingsCache()
}

describe('public settings', () => {
  it('shares payment numbers, prices and which sign-in buttons to show', async () => {
    await setSettings({ wishMoneyNumber: '+961 70 111 222', omtNumber: '+961 3 333 444' })
    const res = await request(app).get('/api/settings/public')
    assert.equal(res.status, 200)
    assert.equal(res.body.data.wishMoneyNumber, '+961 70 111 222')
    assert.deepEqual(res.body.data.subscriptionPrices, { monthly: 15, annual: 120 })
    assert.deepEqual(res.body.data.authProviders, { google: false, facebook: false })
    assert.equal(res.body.data.aiDescriptions, false)
  })

  it('lets admins edit contact and payment details', async () => {
    const admin = await createUser('admin')
    const res = await request(app).patch('/api/admin/settings').set('Cookie', admin.cookie)
      .send({ contactEmail: 'Hello@SouQna.test', omtNumber: '<b>03 000</b>', requireSubscription: false })
    assert.equal(res.status, 200)
    assert.equal(res.body.data.contactEmail, 'hello@souqna.test')
    assert.equal(res.body.data.omtNumber, '03 000')

    const before = sentMail.length
    await request(app).post('/api/contact').send({ name: 'Lina', email: 'lina@test.local', message: 'A question about delivery.' }).expect(202)
    await tick()
    assert.ok(sentMail.slice(before).some(m => m.to === 'hello@souqna.test'))
    await setSettings({ contactEmail: null })
  })
})

describe('maintenance mode', () => {
  afterEach(() => setSettings({ maintenanceMode: false }))

  it('returns 503 to shoppers but keeps sign-in, settings and admins working', async () => {
    await setSettings({ maintenanceMode: true })
    const admin = await createUser('admin')
    assert.equal((await request(app).get('/api/products')).status, 503)
    assert.equal((await request(app).get('/api/settings/public')).status, 200)
    assert.equal((await request(app).get('/api/health')).status, 200)
    assert.equal((await request(app).post('/api/auth/login').send({ email: 'x@test.local', password: 'whatever1' })).status, 401)
    assert.equal((await request(app).get('/api/products').set('Cookie', admin.cookie)).status, 200)
  })
})

describe('vendor subscriptions', () => {
  it('needs a receipt for transfers and an address for cash', async () => {
    const vendor = await createUser('vendor')
    const noProof = await request(app).post('/api/subscriptions').set('Cookie', vendor.cookie).send({ plan: 'monthly', paymentMethod: 'omt' })
    assert.equal(noProof.status, 400)
    const noAddress = await request(app).post('/api/subscriptions').set('Cookie', vendor.cookie).send({ plan: 'monthly', paymentMethod: 'cash_delivery' })
    assert.equal(noAddress.status, 400)
    const card = await request(app).post('/api/subscriptions').set('Cookie', vendor.cookie).send({ plan: 'monthly', paymentMethod: 'credit_card' })
    assert.equal(card.status, 400)

    const cash = await request(app).post('/api/subscriptions').set('Cookie', vendor.cookie)
      .send({ plan: 'annual', paymentMethod: 'cash_delivery', shippingAddress: 'Hamra St, Beirut' })
    assert.equal(cash.status, 201)
    assert.equal(cash.body.data.shipping_address, 'Hamra St, Beirut')
    assert.equal(cash.body.data.amount, 120)
  })

  it('allows one pending request at a time', async () => {
    const vendor = await createUser('vendor')
    const body = { plan: 'monthly', paymentMethod: 'cash_delivery', shippingAddress: 'Jounieh' }
    await request(app).post('/api/subscriptions').set('Cookie', vendor.cookie).send(body).expect(201)
    const second = await request(app).post('/api/subscriptions').set('Cookie', vendor.cookie).send(body)
    assert.equal(second.status, 409)
  })

  it('allows renewing only in the last 7 days, and the renewal starts when the current plan ends', async () => {
    const admin = await createUser('admin')
    const vendor = await createUser('vendor')
    const vendorId = vendor.user.vendor.id
    const current = await prisma.vendorSubscription.create({
      data: { vendorId, plan: 'monthly', status: 'active', amount: '15.00', startDate: new Date(), endDate: new Date(Date.now() + 20 * DAY_MS) },
    })
    const body = { plan: 'monthly', paymentMethod: 'wish_money', paymentProof: 'https://files.test/receipt.png' }
    assert.equal((await request(app).post('/api/subscriptions').set('Cookie', vendor.cookie).send(body)).status, 409)

    const endsSoon = new Date(Date.now() + 3 * DAY_MS)
    await prisma.vendorSubscription.update({ where: { id: current.id }, data: { endDate: endsSoon } })
    const renewal = await request(app).post('/api/subscriptions').set('Cookie', vendor.cookie).send(body)
    assert.equal(renewal.status, 201)

    const before = sentMail.length
    const approved = await request(app).patch(`/api/admin/subscriptions/${renewal.body.data.id}`).set('Cookie', admin.cookie).send({ status: 'active' })
    assert.equal(approved.status, 200)
    assert.equal(new Date(approved.body.data.start_date).getTime(), endsSoon.getTime())
    assert.equal(new Date(approved.body.data.end_date).getTime(), endsSoon.getTime() + 30 * DAY_MS)
    await tick()
    assert.ok(sentMail.slice(before).some(m => m.to === vendor.user.email && /subscription is active/i.test(m.subject)))
  })

  it('blocks new products and AI drafts without an active plan when the site requires one', async () => {
    await setSettings({ requireSubscription: true })
    try {
      const vendor = await createUser('vendor')
      const product = await request(app).post('/api/vendor/products').set('Cookie', vendor.cookie).send({ name: 'Olive oil', price: 12 })
      assert.equal(product.status, 403)
      assert.equal(product.body.needsSubscription, true)
      const ai = await request(app).post('/api/vendor/products/ai-description').set('Cookie', vendor.cookie).send({ name: 'Olive oil' })
      assert.equal(ai.status, 403)

      await prisma.vendorSubscription.create({
        data: { vendorId: vendor.user.vendor.id, plan: 'monthly', status: 'active', amount: '15.00', endDate: new Date(Date.now() + 10 * DAY_MS) },
      })
      await request(app).post('/api/vendor/products').set('Cookie', vendor.cookie).send({ name: 'Olive oil', price: 12 }).expect(201)
      // No GEMINI_API_KEY in tests: the feature reports itself unavailable instead of failing.
      assert.equal((await request(app).post('/api/vendor/products/ai-description').set('Cookie', vendor.cookie).send({ name: 'Olive oil' })).status, 503)
    } finally {
      await setSettings({ requireSubscription: false })
    }
  })

  it('emails the vendor when an admin changes the store status', async () => {
    const admin = await createUser('admin')
    const vendor = await createUser('vendor', { vendorStatus: 'pending' })
    const before = sentMail.length
    await request(app).patch(`/api/admin/vendors/${vendor.user.vendor.id}/status`).set('Cookie', admin.cookie).send({ status: 'active' }).expect(200)
    await tick()
    assert.ok(sentMail.slice(before).some(m => m.to === vendor.user.email && /store is live/i.test(m.subject)))
  })
})

describe('catalog', () => {
  it('only accepts existing categories', async () => {
    const vendor = await createUser('vendor')
    const category = await prisma.category.create({ data: { name: 'Pantry', slug: `pantry-${Date.now()}`, isActive: true } })
    const unknown = await request(app).post('/api/vendor/products').set('Cookie', vendor.cookie).send({ name: 'Thyme', price: 4, category: 'Brand new thing' })
    assert.equal(unknown.status, 400)
    const ok = await request(app).post('/api/vendor/products').set('Cookie', vendor.cookie).send({ name: 'Thyme', price: 4, categoryId: category.id })
    assert.equal(ok.status, 201)
    assert.equal(await prisma.category.count({ where: { name: 'Brand new thing' } }), 0)
  })

  it('counts each store’s visible products live', async () => {
    const vendor = await createUser('vendor')
    await createProduct(vendor.user.vendor.id)
    await createProduct(vendor.user.vendor.id, { status: 'draft' })
    const res = await request(app).get(`/api/vendors/slug/${vendor.user.vendor.slug}`)
    assert.equal(res.body.data.products_count, 1)
  })

  it('lists live stores and products in the sitemap', async () => {
    const vendor = await createUser('vendor')
    const product = await createProduct(vendor.user.vendor.id)
    const res = await request(app).get('/sitemap.xml')
    assert.equal(res.status, 200)
    assert.match(res.headers['content-type'], /xml/)
    assert.ok(res.text.includes(`/product/${product.slug}`))
  })
})

describe('public list cache', () => {
  after(() => setPublicCacheEnabled(false))

  it('serves repeated reads from memory and empties after a successful change', async () => {
    setPublicCacheEnabled(true)
    const first = await request(app).get('/api/categories')
    const second = await request(app).get('/api/categories')
    assert.equal(first.headers['x-cache'], 'MISS')
    assert.equal(second.headers['x-cache'], 'HIT')

    await request(app).post('/api/contact').send({ name: 'L', email: 'bad', message: 'short' }).expect(400)
    assert.equal((await request(app).get('/api/categories')).headers['x-cache'], 'HIT')

    const vendor = await createUser('vendor')
    await request(app).post('/api/vendor/products').set('Cookie', vendor.cookie).send({ name: 'Za\'atar', price: 6 }).expect(201)
    assert.equal((await request(app).get('/api/categories')).headers['x-cache'], 'MISS')
  })
})

describe('email templates', () => {
  const { sendOrderConfirmation, sendPasswordResetEmail } = require('../lib/mailer')
  const order = {
    orderNumber: 'SQ-1',
    items: [{ productName: '<script>alert(1)</script>', quantity: 2, unitPrice: 5 }],
    subtotal: 10, shippingCost: 2, total: 12, shippingName: 'Rana', shippingAddress: 'Hamra', shippingCity: 'Beirut',
  }

  it('writes English by default and Arabic right-to-left when asked, escaping user text', async () => {
    await sendOrderConfirmation('nobody-en@test.local', order)
    await sendOrderConfirmation('nobody-ar@test.local', order, 'ar')
    const en = sentMail.findLast(m => m.to === 'nobody-en@test.local')
    const ar = sentMail.findLast(m => m.to === 'nobody-ar@test.local')
    assert.equal(en.subject, 'Order confirmed — SQ-1')
    assert.match(en.html, /<html lang="en" dir="ltr">/)
    assert.equal(ar.subject, 'تم تأكيد الطلب — SQ-1')
    assert.match(ar.html, /<html lang="ar" dir="rtl">/)
    assert.ok(!en.html.includes('<script>'))
    assert.ok(en.html.includes('&lt;script&gt;'))
  })

  it('greets people without a name', async () => {
    await sendPasswordResetEmail('noname-en@test.local', '', 'tok', 'en')
    await sendPasswordResetEmail('noname-ar@test.local', '', 'tok', 'ar')
    assert.ok(sentMail.findLast(m => m.to === 'noname-en@test.local').html.includes('Hi there,'))
    assert.ok(sentMail.findLast(m => m.to === 'noname-ar@test.local').html.includes('مرحباً،'))
  })
})
