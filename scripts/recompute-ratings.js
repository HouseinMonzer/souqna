// Recomputes every product and store rating from the real reviews in the database.
// Fixes ratings left over from seed data (e.g. 4.8 ★ on a product nobody reviewed).
// Usage: node scripts/recompute-ratings.js            (shows what would change)
//        node scripts/recompute-ratings.js --apply    (writes the changes)
require('dotenv').config({ path: '.env.local', quiet: true })
require('dotenv').config({ quiet: true })
const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()
const apply = process.argv.includes('--apply')
const round = n => Math.round((n || 0) * 10) / 10

async function main() {
  const [byProduct, products, vendors] = await Promise.all([
    prisma.review.groupBy({ by: ['productId'], _avg: { rating: true }, _sum: { rating: true }, _count: { _all: true } }),
    prisma.product.findMany({ select: { id: true, vendorId: true, name: true, rating: true, totalReviews: true } }),
    prisma.vendor.findMany({ select: { id: true, storeName: true, rating: true, totalReviews: true, vendorSummary: { select: { rating: true, reviews: true } } } }),
  ])
  const productStats = new Map(byProduct.map(r => [r.productId, { rating: round(r._avg.rating), count: r._count._all }]))
  // A store's rating is the average over every review of its products.
  const vendorTotals = new Map()
  const vendorOf = new Map(products.map(p => [p.id, p.vendorId]))
  for (const r of byProduct) {
    const vendorId = vendorOf.get(r.productId)
    const t = vendorTotals.get(vendorId) || { sum: 0, count: 0 }
    t.sum += r._sum.rating || 0
    t.count += r._count._all
    vendorTotals.set(vendorId, t)
  }
  const vendorStats = new Map([...vendorTotals].map(([id, t]) => [id, { rating: round(t.sum / t.count), count: t.count }]))

  let changes = 0
  for (const p of products) {
    const real = productStats.get(p.id) || { rating: 0, count: 0 }
    if (Number(p.rating) === real.rating && p.totalReviews === real.count) continue
    changes += 1
    console.log(`product  ${p.name}: ${p.rating} ★ (${p.totalReviews}) → ${real.rating} ★ (${real.count})`)
    if (apply) await prisma.product.update({ where: { id: p.id }, data: { rating: real.rating, totalReviews: real.count } })
  }
  for (const v of vendors) {
    const real = vendorStats.get(v.id) || { rating: 0, count: 0 }
    const summary = v.vendorSummary
    const summaryOff = summary && (Number(summary.rating) !== real.rating || summary.reviews !== real.count)
    if (Number(v.rating) === real.rating && v.totalReviews === real.count && !summaryOff) continue
    changes += 1
    console.log(`store    ${v.storeName}: ${v.rating} ★ (${v.totalReviews}) → ${real.rating} ★ (${real.count})`)
    if (apply) {
      await prisma.vendor.update({ where: { id: v.id }, data: { rating: real.rating, totalReviews: real.count } })
      if (summary) await prisma.vendorSummary.update({ where: { vendorId: v.id }, data: { rating: real.rating, reviews: real.count } })
    }
  }
  console.log(changes === 0 ? 'All ratings already match the reviews.' : `${changes} rating(s) ${apply ? 'fixed' : 'would change — run with --apply to write them'}.`)
}

main().catch(err => { console.error(err); process.exitCode = 1 }).finally(() => prisma.$disconnect())
