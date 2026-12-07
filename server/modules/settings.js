const env = require('../config/env')
const { prisma } = require('../lib/prisma')
const { createRouter } = require('../lib/router')
const { getSettings } = require('../lib/settings')
const { cachePublic } = require('../lib/publicCache')
const { SUBSCRIPTION_PRICES } = require('./subscriptions')
const { publicProductWhere } = require('./catalog')

const { router, get } = createRouter({ tag: 'Site' })

get('/settings/public', { summary: 'Settings anyone may read: payment numbers, contact details, prices, sign-in options' }, async (_req, res) => {
  const s = await getSettings()
  res.json({
    data: {
      siteName: s.siteName,
      currency: s.currency,
      maintenanceMode: s.maintenanceMode,
      requireSubscription: s.requireSubscription,
      wishMoneyNumber: s.wishMoneyNumber,
      omtNumber: s.omtNumber,
      contactEmail: s.contactEmail || env.SUPPORT_EMAIL || null,
      contactPhone: s.contactPhone,
      contactAddress: s.contactAddress,
      subscriptionPrices: Object.fromEntries(Object.entries(SUBSCRIPTION_PRICES).map(([plan, price]) => [plan, Number(price)])),
      // Which social sign-in buttons the client should show.
      authProviders: {
        google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
        facebook: Boolean(env.FACEBOOK_APP_ID && env.FACEBOOK_APP_SECRET),
      },
      aiDescriptions: Boolean(env.GEMINI_API_KEY),
    },
  })
})

get('/stats', { summary: 'Marketplace totals', middleware: [cachePublic] }, async (_req, res) => {
  const [vendors, products, customers, orders] = await Promise.all([
    prisma.vendor.count({ where: { status: 'active' } }),
    prisma.product.count({ where: publicProductWhere }),
    prisma.customer.count(),
    prisma.order.count({ where: { status: { not: 'cancelled' } } }),
  ])
  res.json({ data: { vendors, products, customers, orders } })
})

// ─── Sitemap ─────────────────────────────────────────────────────────────────
// Public pages of the site, built from live data and kept for an hour.
// robots.txt on the site points here (see client/vite.config.ts).
const SITEMAP_TTL_MS = 60 * 60 * 1000
let sitemapCache = { xml: null, at: 0 }
const xmlEscape = s => String(s).replace(/[<>&'"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]))

async function buildSitemap() {
  const base = (env.SITE_URL || env.CLIENT_URL).replace(/\/+$/, '')
  const [vendors, products] = await Promise.all([
    prisma.vendor.findMany({ where: { status: 'active' }, select: { slug: true, updatedAt: true } }),
    prisma.product.findMany({ where: publicProductWhere, select: { slug: true, updatedAt: true } }),
  ])
  const urls = [
    ...['/', '/shop', '/vendors', '/about', '/contact', '/privacy', '/terms'].map(path => ({ path })),
    ...vendors.map(v => ({ path: `/vendors/${encodeURIComponent(v.slug)}`, updatedAt: v.updatedAt })),
    ...products.map(p => ({ path: `/product/${encodeURIComponent(p.slug)}`, updatedAt: p.updatedAt })),
  ]
  const body = urls.map(u => `  <url><loc>${xmlEscape(base + u.path)}</loc>${u.updatedAt ? `<lastmod>${u.updatedAt.toISOString().slice(0, 10)}</lastmod>` : ''}</url>`)
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body.join('\n')}\n</urlset>\n`
}

async function sitemap(_req, res) {
  if (!sitemapCache.xml || Date.now() - sitemapCache.at > SITEMAP_TTL_MS) {
    sitemapCache = { xml: await buildSitemap(), at: Date.now() }
  }
  res.type('application/xml').set('Cache-Control', 'public, max-age=3600').send(sitemapCache.xml)
}

get('/sitemap.xml', { summary: 'Sitemap of public pages' }, sitemap)

module.exports = { router, sitemap }
