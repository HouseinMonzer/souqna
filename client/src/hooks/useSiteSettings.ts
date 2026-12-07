import { useEffect, useState } from 'react'
import { apiFetch } from '../lib/api'

export interface SiteSettings {
  siteName: string
  currency: string
  maintenanceMode: boolean
  requireSubscription: boolean
  wishMoneyNumber: string | null
  omtNumber: string | null
  contactEmail: string | null
  contactPhone: string | null
  contactAddress: string | null
  subscriptionPrices: { monthly: number; annual: number }
  authProviders: { google: boolean; facebook: boolean }
  aiDescriptions: boolean
}

let cached: SiteSettings | null = null
let pending: Promise<SiteSettings | null> | null = null

export function loadSiteSettings(): Promise<SiteSettings | null> {
  if (cached) return Promise.resolve(cached)
  pending ??= apiFetch<{ data: SiteSettings }>('/api/settings/public')
    .then(r => (cached = r.data))
    .catch(() => null)
    .finally(() => { pending = null })
  return pending
}

/** Clears the copy kept in memory, e.g. after an admin edits the settings. */
export function invalidateSiteSettings() {
  cached = null
}

/** Public site settings, fetched once per page load. Null while loading or if the API is unreachable. */
export function useSiteSettings(): SiteSettings | null {
  const [settings, setSettings] = useState<SiteSettings | null>(cached)
  useEffect(() => {
    if (cached) return
    let active = true
    loadSiteSettings().then(s => { if (active) setSettings(s) })
    return () => { active = false }
  }, [])
  return settings
}
