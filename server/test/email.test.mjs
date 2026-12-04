// Email templates: language, direction and escaping. Nothing is sent: the transport is replaced.
import { createRequire } from 'node:module'
import { describe, it, expect, beforeAll, beforeEach } from 'vitest'

const require = createRequire(import.meta.url)
let email
const sent = []

beforeAll(() => {
  process.env.SMTP_HOST = 'fake.test'
  const nodemailer = require('nodemailer')
  nodemailer.createTransport = () => ({ sendMail: async m => { sent.push(m); return {} } })
  email = require('../email.js')
})

beforeEach(() => {
  sent.length = 0
  email.setLanguageResolver(null)
})

const items = [{ productName: '<script>alert(1)</script>', quantity: 2, unitPrice: 5 }]
const order = { orderNumber: 'SQ-1', items, subtotal: 10, shippingCost: 2, total: 12, shippingName: 'Rana', shippingAddress: 'Hamra', shippingCity: 'Beirut' }

describe('email language', () => {
  it('defaults to English', async () => {
    await email.sendOrderConfirmation('a@x.test', order)
    expect(sent[0].subject).toBe('Order confirmed — SQ-1')
    expect(sent[0].html).toContain('<html lang="en" dir="ltr">')
  })

  it('writes Arabic, right-to-left, when asked', async () => {
    await email.sendOrderConfirmation('a@x.test', order, 'ar')
    expect(sent[0].subject).toBe('تم تأكيد الطلب — SQ-1')
    expect(sent[0].html).toContain('<html lang="ar" dir="rtl">')
    expect(sent[0].html).toContain('عنوان التوصيل')
  })

  it('uses the language saved for the recipient', async () => {
    email.setLanguageResolver(async to => (to === 'ar@x.test' ? 'ar' : 'en'))
    await email.sendVendorStatusEmail('ar@x.test', { storeName: 'Zaatar', status: 'active' })
    await email.sendVendorStatusEmail('en@x.test', { storeName: 'Zaatar', status: 'active' })
    expect(sent[0].subject).toContain('متجرك أصبح فعّالاً')
    expect(sent[1].subject).toContain('Your store is live')
  })

  it('falls back to English if the lookup fails', async () => {
    email.setLanguageResolver(async () => { throw new Error('db down') })
    await email.sendPasswordResetEmail('a@x.test', 'Rana', 'tok')
    expect(sent[0].subject).toBe('Reset your SouQna password')
  })
})

describe('email safety', () => {
  it('escapes text that came from users', async () => {
    await email.sendOrderConfirmation('a@x.test', order, 'en')
    expect(sent[0].html).not.toContain('<script>')
    expect(sent[0].html).toContain('&lt;script&gt;')
  })

  it('greets people without a name', async () => {
    await email.sendPasswordResetEmail('a@x.test', '', 'tok', 'en')
    await email.sendPasswordResetEmail('a@x.test', '', 'tok', 'ar')
    expect(sent[0].html).toContain('Hi there,')
    expect(sent[1].html).toContain('مرحباً،')
  })
})
