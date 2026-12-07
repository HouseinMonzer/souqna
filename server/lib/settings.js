const { prisma } = require('./prisma')

const DEFAULT_SETTINGS = {
  siteName: 'SouQna',
  currency: 'USD',
  commissionRate: 10,
  autoApproveVendors: false,
  maintenanceMode: false,
  requireSubscription: false,
  wishMoneyNumber: null,
  omtNumber: null,
  contactEmail: null,
  contactPhone: null,
  contactAddress: null,
}

const TTL_MS = 30_000
let cache = { value: null, at: 0 }

// Read on many requests (maintenance check), so kept for 30s; admin edits call clearSettingsCache.
async function getSettings({ fresh = false } = {}) {
  if (!fresh && cache.value && Date.now() - cache.at < TTL_MS) return cache.value
  try {
    const row = await prisma.siteSettings.upsert({ where: { id: 'singleton' }, update: {}, create: { id: 'singleton' } })
    cache = { value: row, at: Date.now() }
    return row
  } catch {
    return cache.value || DEFAULT_SETTINGS
  }
}

function clearSettingsCache() {
  cache = { value: null, at: 0 }
}

async function hasActiveSubscription(vendorId, db = prisma) {
  const sub = await db.vendorSubscription.findFirst({
    where: { vendorId, status: 'active', OR: [{ endDate: null }, { endDate: { gt: new Date() } }] },
    select: { id: true },
  })
  return Boolean(sub)
}

module.exports = { getSettings, clearSettingsCache, hasActiveSubscription }
