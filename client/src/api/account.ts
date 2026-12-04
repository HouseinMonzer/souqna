import { apiFetch } from '../lib/api'
import type { AuthUser } from '../types/database.types'

export interface AccountUpdate {
  fullName?: string
  phone?: string | null
  address?: string | null
  city?: string | null
}

export interface PublicSettings {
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
  authProviders?: { google: boolean; facebook: boolean }
}

const post = <T,>(path: string, body: unknown) => apiFetch<T>(path, { method: 'POST', body: JSON.stringify(body) })

export const accountService = {
  forgotPassword: (email: string) => post<{ message: string }>('/api/auth/forgot-password', { email }),
  resetPassword: (token: string, password: string) => post<{ message: string }>('/api/auth/reset-password', { token, password }),
  changePassword: (currentPassword: string, newPassword: string) =>
    post<{ message: string }>('/api/me/password', { currentPassword: currentPassword || undefined, newPassword }),
  async update(data: AccountUpdate) {
    const res = await apiFetch<{ user: AuthUser }>('/api/me', { method: 'PATCH', body: JSON.stringify(data) })
    return res.user
  },
  sendContact: (data: { name: string; email: string; subject?: string; message: string }) =>
    post<{ message: string }>('/api/contact', data),
}

let settingsPromise: Promise<PublicSettings> | null = null
// Site settings change rarely; one request per page load is enough
export function getPublicSettings() {
  settingsPromise ||= apiFetch<{ data: PublicSettings }>('/api/settings/public')
    .then(res => res.data)
    .catch(err => { settingsPromise = null; throw err })
  return settingsPromise
}
