// Public lists (products, categories, vendors, stats) are the same for every
// visitor and cost several database round trips, so their JSON is kept briefly.
// Only routes whose answer never depends on the viewer may use cachePublic.
// Any successful write anywhere in the API empties it, so new products, stock,
// reviews and admin actions show up on the next request.
const TTL_MS = 60_000
const MAX_ENTRIES = 500
const entries = new Map()
// Tests seed the database directly, so the cache is off there unless a test turns it on.
let enabled = process.env.NODE_ENV !== 'test'
const setPublicCacheEnabled = value => { enabled = value; entries.clear() }

function cachePublic(req, res, next) {
  if (!enabled) return next()
  const key = req.originalUrl
  const hit = entries.get(key)
  if (hit && Date.now() - hit.at < TTL_MS) {
    res.set('X-Cache', 'HIT')
    return res.json(hit.body)
  }
  const sendJson = res.json.bind(res)
  res.json = body => {
    if (res.statusCode === 200) {
      if (entries.size >= MAX_ENTRIES) entries.clear()
      entries.set(key, { at: Date.now(), body })
    }
    res.set('X-Cache', 'MISS')
    return sendJson(body)
  }
  next()
}

function clearPublicCache() {
  entries.clear()
}

function clearOnWrite(req, res, next) {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    res.on('finish', () => { if (res.statusCode < 400) clearPublicCache() })
  }
  next()
}

module.exports = { cachePublic, clearPublicCache, clearOnWrite, setPublicCacheEnabled }
