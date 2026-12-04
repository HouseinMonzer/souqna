import { useEffect, useState } from 'react'
import { getPublicSettings } from '../api/account'

export type SocialProviders = { google: boolean; facebook: boolean }

// Which social sign-in buttons to show: only the ones the server has credentials for.
// null while loading, so the pages can avoid flashing a button that then disappears.
export function useSocialProviders(): SocialProviders | null {
  const [providers, setProviders] = useState<SocialProviders | null>(null)
  useEffect(() => {
    let active = true
    getPublicSettings()
      .then(s => { if (active) setProviders(s.authProviders ?? { google: true, facebook: true }) })
      .catch(() => { if (active) setProviders({ google: true, facebook: false }) })
    return () => { active = false }
  }, [])
  return providers
}
