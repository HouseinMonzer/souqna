import type { ComponentType } from 'react'
import { InstagramIcon, FacebookIcon, TikTokIcon, YouTubeIcon, XIcon, LinkedInIcon, WhatsAppIcon } from './SocialIcons'

// Lookup by platform key — used by VendorProfilePage to render dynamic links.
export const PlatformIcon: Record<string, ComponentType<{ size?: number; color?: string }>> = {
  instagram: InstagramIcon,
  facebook:  FacebookIcon,
  tiktok:    TikTokIcon,
  youtube:   YouTubeIcon,
  twitter:   XIcon,
  x:         XIcon,
  linkedin:  LinkedInIcon,
  whatsapp:  WhatsAppIcon,
}
