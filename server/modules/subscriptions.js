const { prisma } = require('../lib/prisma')
const { createRouter } = require('../lib/router')
const { z, httpUrl, imageDataUrl } = require('../lib/validation')
const { uploadDataUrl } = require('../lib/storage')
const { HttpError, badRequest } = require('../lib/errors')
const { sanitizeOrNull } = require('../lib/sanitize')
const { mapSubscription } = require('../lib/mappers')
const { limiters } = require('../middleware/security')
const { requireVendorAccount } = require('../middleware/auth')

const { router, get, post } = createRouter({ tag: 'Subscriptions' })

const SUBSCRIPTION_PRICES = { monthly: '15.00', annual: '120.00' }
const PLAN_DAYS = { monthly: 30, annual: 365 }
const DAY_MS = 24 * 60 * 60 * 1000
const RENEW_WINDOW_DAYS = 7
const subscriptionInclude = { vendor: { select: { storeName: true, slug: true, logoUrl: true } } }

// True when the vendor still has another active plan that has not ended.
async function hasOtherActivePlan(db, vendorId, excludeId, now = new Date()) {
  const count = await db.vendorSubscription.count({
    where: { vendorId, status: 'active', id: { not: excludeId }, OR: [{ endDate: null }, { endDate: { gte: now } }] },
  })
  return count > 0
}

post('/subscriptions', {
  summary: 'Request a vendor subscription (pending admin approval)',
  auth: true,
  middleware: [limiters.upload, ...requireVendorAccount],
  body: z.object({
    plan: z.enum(['monthly', 'annual']),
    // Card payments are not offered; the enum value stays only for old rows.
    paymentMethod: z.enum(['wish_money', 'omt', 'cash_delivery']),
    paymentProof: z.union([imageDataUrl, httpUrl]).optional().nullable(),
    shippingAddress: z.string().trim().max(500).optional().nullable(),
  }),
}, async (req, res) => {
  const input = req.body
  const vendorId = req.currentUser.vendor.id
  if (input.paymentMethod !== 'cash_delivery' && !input.paymentProof) {
    throw badRequest('Please upload a screenshot or photo of your payment receipt.')
  }
  if (input.paymentMethod === 'cash_delivery' && !input.shippingAddress) {
    throw badRequest('Please enter the address where we should collect the cash.')
  }
  const pending = await prisma.vendorSubscription.findFirst({ where: { vendorId, status: 'pending_payment' }, select: { id: true } })
  if (pending) throw new HttpError(409, 'You already have a subscription request waiting for approval.')
  const renewWindowStart = new Date(Date.now() + RENEW_WINDOW_DAYS * DAY_MS)
  const longActive = await prisma.vendorSubscription.findFirst({
    where: { vendorId, status: 'active', endDate: { gt: renewWindowStart } },
    select: { id: true },
  })
  if (longActive) throw new HttpError(409, `Your subscription is still active. You can renew in the last ${RENEW_WINDOW_DAYS} days before it ends.`)

  const proofUrl = input.paymentProof?.startsWith('data:')
    ? (await uploadDataUrl(input.paymentProof, 'payment-proof')).url
    : input.paymentProof || null
  const sub = await prisma.vendorSubscription.create({
    data: {
      vendorId,
      plan: input.plan,
      status: 'pending_payment',
      paymentMethod: input.paymentMethod,
      amount: SUBSCRIPTION_PRICES[input.plan],
      paymentProof: proofUrl,
      shippingAddress: input.paymentMethod === 'cash_delivery' ? sanitizeOrNull(input.shippingAddress) : null,
    },
    include: subscriptionInclude,
  })
  res.status(201).json({ data: mapSubscription(sub) })
})

get('/subscriptions/my', { summary: 'Your latest subscription', auth: true, middleware: requireVendorAccount }, async (req, res) => {
  const sub = await prisma.vendorSubscription.findFirst({
    where: { vendorId: req.currentUser.vendor.id },
    orderBy: { createdAt: 'desc' },
    include: subscriptionInclude,
  })
  res.json({ data: mapSubscription(sub) })
})

module.exports = { router, PLAN_DAYS, SUBSCRIPTION_PRICES, subscriptionInclude, hasOtherActivePlan }
