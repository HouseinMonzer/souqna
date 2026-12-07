import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { MailCheck } from 'lucide-react'
import { Button, FormField, Input } from '../components/ui'
import { AuthShell } from '../components/auth/AuthShell'
import { apiFetch } from '../lib/api'
import { usePageTitle } from '../hooks/usePageTitle'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function ForgotPasswordPage() {
  const { t } = useTranslation()
  usePageTitle(t('auth.forgotTitle'))
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!EMAIL.test(email.trim())) return setError(t('auth.emailInvalid'))
    setError('')
    setLoading(true)
    try {
      await apiFetch('/api/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email: email.trim() }) })
      setSent(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.loadError'))
    } finally {
      setLoading(false)
    }
  }

  if (sent) {
    return (
      <AuthShell title={t('auth.forgotSentTitle')}>
        <div className="grid gap-5">
          <span className="flex size-14 items-center justify-center rounded-full bg-primary-soft text-primary-soft-fg"><MailCheck aria-hidden className="size-7" /></span>
          <p className="text-fg-muted">{t('auth.forgotSentText', { email: email.trim() })}</p>
          <Button asChild variant="outline"><Link to="/login">{t('auth.backToLogin')}</Link></Button>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell title={t('auth.forgotTitle')} subtitle={t('auth.forgotSubtitle')}>
      <form onSubmit={submit} noValidate className="grid gap-4">
        <FormField label={t('auth.email')} error={error}>
          <Input type="email" autoComplete="email" dir="ltr" autoFocus value={email} onChange={e => setEmail(e.target.value)} />
        </FormField>
        <Button type="submit" size="lg" loading={loading}>{t('auth.forgotButton')}</Button>
      </form>
      <Link to="/login" className="text-center text-sm font-medium text-primary hover:underline">{t('auth.backToLogin')}</Link>
    </AuthShell>
  )
}
