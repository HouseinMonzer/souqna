const jwt = require('jsonwebtoken')
const env = require('../config/env')
const { prisma } = require('../lib/prisma')
const { getSettings } = require('../lib/settings')
const { AUTH_COOKIE } = require('./auth')

// Sign-in, admin, health and the public settings keep working so an admin can turn it off.
const OPEN = [/^\/api\/(health|ready)$/, /^\/api\/auth\//, /^\/api\/admin\//, /^\/api\/settings\/public$/, /^\/api\/docs/]

async function isAdmin(req) {
  const token = req.cookies?.[AUTH_COOKIE]
  if (!token) return false
  try {
    const { userId } = jwt.verify(token, env.JWT_SECRET)
    const profile = await prisma.profile.findUnique({ where: { userId }, select: { role: true } })
    return profile?.role === 'admin'
  } catch {
    return false
  }
}

async function maintenance(req, res, next) {
  if (!req.path.startsWith('/api/') || OPEN.some(re => re.test(req.path))) return next()
  if (!(await getSettings()).maintenanceMode) return next()
  if (await isAdmin(req)) return next()
  res.status(503).json({ message: 'SouQna is under maintenance. Please check back soon.', maintenance: true })
}

module.exports = { maintenance }
