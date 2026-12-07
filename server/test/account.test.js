const { describe, it, after } = require('node:test')
const assert = require('node:assert/strict')
const request = require('supertest')
const bcrypt = require('bcrypt')
const { app, prisma, createUser, teardown } = require('./helpers')
const { sentMail } = require('../lib/mailer')

after(teardown)

const tick = () => new Promise(resolve => setTimeout(resolve, 50))
const tokenFrom = html => html.match(/token=([a-f0-9]{64})/)?.[1]
const cookieOf = res => res.headers['set-cookie']?.find(c => c.startsWith('souqna_token='))?.split(';')[0]

async function userWithPassword(email, password, language) {
  return prisma.user.create({
    data: {
      email,
      passwordHash: await bcrypt.hash(password, 4),
      isVerified: true,
      profile: { create: { fullName: 'Rana Haddad', role: 'customer', language } },
      customer: { create: {} },
    },
  })
}

describe('password reset', () => {
  it('gives the same reply for unknown and known emails', async () => {
    await userWithPassword('reset-known@test.local', 'old-password-1')
    const unknown = await request(app).post('/api/auth/forgot-password').send({ email: 'nobody@test.local' })
    const known = await request(app).post('/api/auth/forgot-password').send({ email: 'reset-known@test.local' })
    assert.equal(unknown.status, 200)
    assert.equal(known.status, 200)
    assert.equal(unknown.body.message, known.body.message)
  })

  it('stores only a hash, resets once and signs out existing sessions', async () => {
    const user = await userWithPassword('reset-flow@test.local', 'old-password-1')
    const login = await request(app).post('/api/auth/login').send({ email: user.email, password: 'old-password-1' })
    const oldCookie = cookieOf(login)
    assert.ok(oldCookie)

    await request(app).post('/api/auth/forgot-password').send({ email: user.email }).expect(200)
    await tick()
    const mail = sentMail.findLast(m => m.to === user.email)
    const token = tokenFrom(mail.html)
    assert.ok(token)
    const stored = await prisma.user.findUnique({ where: { id: user.id } })
    assert.notEqual(stored.passwordResetToken, token)

    await request(app).post('/api/auth/reset-password').send({ token, password: 'new-password-1' }).expect(200)
    const reused = await request(app).post('/api/auth/reset-password').send({ token, password: 'another-pass-1' })
    assert.equal(reused.status, 400)

    assert.equal((await request(app).get('/api/auth/me').set('Cookie', oldCookie)).status, 401)
    await request(app).post('/api/auth/login').send({ email: user.email, password: 'new-password-1' }).expect(200)
  })
})

describe('account', () => {
  it('changes the password, keeps this device signed in and signs out the others', async () => {
    const user = await userWithPassword('change@test.local', 'old-password-1')
    const deviceA = cookieOf(await request(app).post('/api/auth/login').send({ email: user.email, password: 'old-password-1' }))
    const deviceB = cookieOf(await request(app).post('/api/auth/login').send({ email: user.email, password: 'old-password-1' }))

    const wrong = await request(app).post('/api/me/password').set('Cookie', deviceA)
      .send({ currentPassword: 'not-it-at-all', newPassword: 'new-password-1' })
    assert.equal(wrong.status, 400)

    const changed = await request(app).post('/api/me/password').set('Cookie', deviceA)
      .send({ currentPassword: 'old-password-1', newPassword: 'new-password-1' })
    assert.equal(changed.status, 200)
    const fresh = cookieOf(changed)

    assert.equal((await request(app).get('/api/auth/me').set('Cookie', fresh)).status, 200)
    assert.equal((await request(app).get('/api/auth/me').set('Cookie', deviceB)).status, 401)
  })

  it('lets an account without a password set one', async () => {
    const { user, cookie } = await createUser('customer')
    const res = await request(app).post('/api/me/password').set('Cookie', cookie).send({ newPassword: 'first-password-1' })
    assert.equal(res.status, 200)
    await request(app).post('/api/auth/login').send({ email: user.email, password: 'first-password-1' }).expect(200)
  })

  it('updates name and phone', async () => {
    const { cookie } = await createUser('customer')
    const res = await request(app).patch('/api/me').set('Cookie', cookie).send({ fullName: 'Karim Saad', phone: '+961 70 000 000' })
    assert.equal(res.status, 200)
    assert.equal(res.body.user.profile.full_name, 'Karim Saad')
    assert.equal(res.body.user.profile.phone, '+961 70 000 000')
  })

  it('keeps an admin an admin when they open a store', async () => {
    const { user, cookie } = await createUser('admin')
    await request(app).post('/api/vendor/setup').set('Cookie', cookie).send({ storeName: 'Admin Shop' }).expect(201)
    const profile = await prisma.profile.findUnique({ where: { userId: user.id } })
    assert.equal(profile.role, 'admin')
  })
})

describe('email language', () => {
  it('saves the language the site is shown in and writes emails in it', async () => {
    const { user, cookie } = await createUser('customer')
    await request(app).get('/api/auth/me').set('Cookie', cookie).set('X-Lang', 'ar').expect(200)
    await tick()
    assert.equal((await prisma.profile.findUnique({ where: { userId: user.id } })).language, 'ar')

    await request(app).put('/api/me/language').set('Cookie', cookie).send({ language: 'en' }).expect(200)
    const bad = await request(app).put('/api/me/language').set('Cookie', cookie).send({ language: 'fr' })
    assert.equal(bad.status, 400)
  })

  it('sends Arabic, right-to-left emails to Arabic readers', async () => {
    const user = await userWithPassword('arabic@test.local', 'old-password-1', 'ar')
    await request(app).post('/api/auth/forgot-password').send({ email: user.email }).expect(200)
    await tick()
    const mail = sentMail.findLast(m => m.to === user.email)
    assert.match(mail.html, /dir="rtl"/)
    assert.match(mail.subject, /سوقنا/)
  })

  it('escapes user data in emails', async () => {
    const user = await prisma.user.create({
      data: { email: 'escape@test.local', isVerified: true, profile: { create: { fullName: '<script>x</script>', role: 'customer' } } },
    })
    await request(app).post('/api/auth/forgot-password').send({ email: user.email }).expect(200)
    await tick()
    const mail = sentMail.findLast(m => m.to === user.email)
    assert.doesNotMatch(mail.html, /<script>/)
  })
})
