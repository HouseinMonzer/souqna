import { useEffect, useState } from 'react'
import { apiFetch } from '../lib/api'

export type SiteStats = { vendors: number; products: number; customers: number; orders: number }

// One request per page load, shared by every component that shows the numbers
let cached: Promise<SiteStats | null> | null = null

export function useSiteStats() {
  const [stats, setStats] = useState<SiteStats | null>(null)
  useEffect(() => {
    cached ||= apiFetch<{ data: SiteStats }>('/api/stats').then(r => r.data).catch(() => null)
    let alive = true
    cached.then(s => { if (alive) setStats(s) })
    return () => { alive = false }
  }, [])
  return stats
}

export function formatCount(n: number) {
  return n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(n)
}
