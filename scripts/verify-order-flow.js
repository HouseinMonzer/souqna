// End-to-end check of ordering: customer orders, vendor accepts/ships/delivers, cancel restores stock.
// Usage: node scripts/verify-order-flow.js
// Starts its own API on port 4101 and creates throwaway users/products, all deleted at the end.
require('dotenv').config({ path: '.env.local' })
require('dotenv').config()

const { spawn } = require('child_process')
const bcrypt = require('bcrypt')
const { PrismaClient } = require('@prisma/client')

const PORT = 4101
const baseUrl = `http://localhost:${PORT}`
const stamp = Date.now()
const password = 'Password123!'
const customerEmail = `ordercheck-buyer-${stamp}@souqna.test`
const vendorEmail = `ordercheck-seller-${stamp}@souqna.test`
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
    data: { email: customerEmail, passwordHash, isVerified: true, profile: { create: { fullName: 'Order Buyer', role: 'customer' } }, customer: { create: {} } },
  })
  const seller = await prisma.user.create({
    data: {
      email: vendorEmail, passwordHash, isVerified: true,
      profile: { create: { fullName: 'Order Seller', role: 'vendor' } },
      vendor: { create: { storeName: `Check Store ${stamp}`, slug: `check-store-${stamp}`, status: 'active' } },
    },
    include: { vendor: true },
  })
  const product = await prisma.product.create({
    data: {
      vendorId: seller.vendor.id, name: `Check Product ${stamp}`, slug: `check-product-${stamp}`,
      price: 10, stock: 5, status: 'active', approvalStatus: 'approved',
    },
  })
  return { vendorId: seller.vendor.id, productId: product.id }
}

async function cleanup(ids) {
  if (ids?.vendorId) {
    const orders = await prisma.order.findMany({ where: { orderItems: { some: { vendorId: ids.vendorId } } }, select: { id: true } })
    await prisma.order.deleteMany({ where: { id: { in: orders.map(o => o.id) } } })
    await prisma.product.deleteMany({ where: { vendorId: ids.vendorId } })
  }
  await prisma.user.deleteMany({ where: { email: { in: [customerEmail, vendorEmail] } } })
}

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
    ids = await setup()
    const buyer = await login(customerEmail)
    const seller = await login(vendorEmail)
    const stockOf = async () => (await prisma.product.findUnique({ where: { id: ids.productId } })).stock

    const shipping = { shipping_name: 'Buyer', shipping_address: 'Hamra St', shipping_city: 'Beirut', shipping_phone: '+96170000000', payment_method: 'cash_delivery' }
    const placed = await request('/api/orders', { method: 'POST', cookie: buyer, body: JSON.stringify({ cartItems: [{ product_id: ids.productId, quantity: 2 }], shippingInfo: shipping }) })
    expect(placed.status === 201, 'customer places an order', placed.body)
    expect(await stockOf() === 3, 'stock goes down by the quantity ordered')
    const orderId = placed.body.data.id
    const itemId = placed.body.data.order_items[0].id

    const mine = await request('/api/orders/my', { cookie: buyer })
    expect(mine.body?.data?.some(o => o.id === orderId), 'order shows in the customer\'s order list')

    const detail = await request(`/api/orders/${orderId}`, { cookie: buyer })
    expect(detail.status === 200 && detail.body.data.can_cancel === true, 'customer can open the order and may cancel it', detail.body)

    const stranger = await request(`/api/orders/${orderId}`, { cookie: seller.replace(/.$/, 'x') })
    expect(stranger.status === 401, 'a bad session cannot read the order', stranger.status)

    const vendorList = await request('/api/vendor/orders', { cookie: seller })
    expect(vendorList.body?.data?.some(o => o.id === orderId), 'order shows in the vendor\'s dashboard list')

    const skip = await request(`/api/vendor/orders/${itemId}/status`, { method: 'PATCH', cookie: seller, body: JSON.stringify({ status: 'delivered' }) })
    expect(skip.status === 409, 'vendor cannot jump straight from pending to delivered', skip.status)

    for (const status of ['confirmed', 'shipped', 'delivered']) {
      const res = await request(`/api/vendor/orders/${itemId}/status`, { method: 'PATCH', cookie: seller, body: JSON.stringify({ status, trackingNumber: status === 'shipped' ? 'TRK1' : undefined }) })
      expect(res.status === 200, `vendor marks the item ${status}`, res.body)
    }
    const delivered = await prisma.order.findUnique({ where: { id: orderId } })
    expect(delivered.status === 'delivered' && delivered.paymentStatus === 'paid', 'order becomes delivered and cash-on-delivery becomes paid', delivered)
    const product = await prisma.product.findUnique({ where: { id: ids.productId } })
    expect(product.totalSold === 2, 'product sold counter goes up on delivery', product.totalSold)

    const late = await request(`/api/orders/${orderId}/cancel`, { method: 'POST', cookie: buyer })
    expect(late.status === 409, 'customer cannot cancel a delivered order', late.status)

    const second = await request('/api/orders', { method: 'POST', cookie: buyer, body: JSON.stringify({ cartItems: [{ product_id: ids.productId, quantity: 3 }], shippingInfo: shipping }) })
    expect(second.status === 201 && await stockOf() === 0, 'second order uses the remaining stock', second.body)
    const tooMany = await request('/api/orders', { method: 'POST', cookie: buyer, body: JSON.stringify({ cartItems: [{ product_id: ids.productId, quantity: 1 }], shippingInfo: shipping }) })
    expect(tooMany.status === 409, 'ordering when out of stock is refused', tooMany.status)

    const cancelled = await request(`/api/orders/${second.body.data.id}/cancel`, { method: 'POST', cookie: buyer })
    expect(cancelled.status === 200 && cancelled.body.data.status === 'cancelled', 'customer cancels a pending order', cancelled.body)
    expect(await stockOf() === 3, 'cancelling puts the stock back')

    console.log('order flow verified')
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
