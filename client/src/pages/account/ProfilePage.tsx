import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, FormField, Input, toast } from '../../components/ui'
import { PasswordInput, PasswordStrength } from '../../components/auth/PasswordInput'
import { useAuthStore } from '../../store/authStore'
import { apiFetch } from '../../lib/api'
import { usePageTitle } from '../../hooks/usePageTitle'
import type { AuthUser } from '../../types/database.types'

const PHONE = /^\+?[\d\s()-]{6,30}$/
const errorMessage = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback)

function DetailsForm({ user }: { user: AuthUser }) {
  const { t } = useTranslation()
  const setUser = useAuthStore(s => s.setUser)
  const [fullName, setFullName] = useState(user.profile?.full_name ?? '')
  const [phone, setPhone] = useState(user.profile?.phone ?? '')
  const [errors, setErrors] = useState<{ fullName?: string; phone?: string }>({})
  const [saving, setSaving] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const next: typeof errors = {}
    if (fullName.trim().length < 2) next.fullName = t('auth.nameShort')
    if (phone.trim() && !PHONE.test(phone.trim())) next.phone = t('checkout.phoneInvalid')
    setErrors(next)
    if (Object.keys(next).length) return
    setSaving(true)
    try {
      const res = await apiFetch<{ user: AuthUser }>('/api/me', {
        method: 'PATCH', body: JSON.stringify({ fullName: fullName.trim(), phone: phone.trim() || null }),
      })
      setUser(res.user)
      toast({ title: t('account.saved'), tone: 'success' })
    } catch (err) {
      toast({ title: errorMessage(err, t('common.loadError')), tone: 'danger' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('account.details')}</CardTitle>
        <CardDescription dir="ltr" className="text-start">{user.email}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} noValidate className="grid gap-4 sm:max-w-md">
          <FormField label={t('auth.fullName')} error={errors.fullName}>
            <Input autoComplete="name" value={fullName} onChange={e => setFullName(e.target.value)} />
          </FormField>
          <FormField label={t('checkout.phone')} error={errors.phone}>
            <Input type="tel" autoComplete="tel" dir="ltr" value={phone} onChange={e => setPhone(e.target.value)} />
          </FormField>
          <Button type="submit" loading={saving} className="justify-self-start">{t('account.saveChanges')}</Button>
        </form>
      </CardContent>
    </Card>
  )
}

function PasswordForm({ hasPassword }: { hasPassword: boolean }) {
  const { t } = useTranslation()
  const loadUser = useAuthStore(s => s.loadUser)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<{ current?: string; next?: string; confirm?: string }>({})
  const [saving, setSaving] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const found: typeof errors = {}
    if (hasPassword && !current) found.current = t('auth.required')
    if (next.length < 8) found.next = t('auth.passwordShort')
    if (confirm !== next) found.confirm = t('auth.passwordMismatch')
    setErrors(found)
    if (Object.keys(found).length) return
    setSaving(true)
    try {
      await apiFetch('/api/me/password', {
        method: 'POST', body: JSON.stringify({ currentPassword: hasPassword ? current : undefined, newPassword: next }),
      })
      setCurrent(''); setNext(''); setConfirm('')
      toast({ title: t('account.passwordUpdated'), description: t('account.passwordUpdatedHint'), tone: 'success' })
      if (!hasPassword) void loadUser()
    } catch (err) {
      setErrors({ current: errorMessage(err, t('common.loadError')) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{hasPassword ? t('account.changePassword') : t('account.setPassword')}</CardTitle>
        <CardDescription>{hasPassword ? t('account.changePasswordHint') : t('account.setPasswordHint')}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} noValidate className="grid gap-4 sm:max-w-md">
          {hasPassword && (
            <FormField label={t('account.currentPassword')} error={errors.current}>
              <PasswordInput autoComplete="current-password" value={current} onChange={e => setCurrent(e.target.value)} />
            </FormField>
          )}
          <FormField label={t('auth.newPassword')} error={errors.next ?? (!hasPassword ? errors.current : undefined)} hint={t('auth.passwordHint')}>
            <PasswordInput autoComplete="new-password" value={next} onChange={e => setNext(e.target.value)} />
          </FormField>
          <PasswordStrength password={next} />
          <FormField label={t('auth.confirmPassword')} error={errors.confirm}>
            <PasswordInput autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} />
          </FormField>
          <Button type="submit" loading={saving} className="justify-self-start">
            {hasPassword ? t('account.changePassword') : t('account.setPassword')}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

export default function ProfilePage() {
  const { t } = useTranslation()
  usePageTitle(t('account.profile'))
  const user = useAuthStore(s => s.user)
  if (!user) return null
  return (
    <div className="grid gap-6">
      <h1 className="text-3xl font-semibold">{t('account.profile')}</h1>
      <DetailsForm user={user} />
      <PasswordForm hasPassword={user.hasPassword !== false} />
    </div>
  )
}
