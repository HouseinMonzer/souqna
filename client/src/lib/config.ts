// Contact fallbacks set per deployment (see client/.env.example). Admins set payment
// numbers and contact details in the dashboard; those come from /api/settings/public.
// Empty values hide the related UI rather than showing placeholders.
const value = (raw: string | undefined) => raw?.trim() || null

export const config = {
  supportEmail: value(import.meta.env.VITE_SUPPORT_EMAIL),
  supportWhatsapp: value(import.meta.env.VITE_SUPPORT_WHATSAPP),
}
