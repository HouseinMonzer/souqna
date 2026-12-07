import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button, FormField } from '../components/ui'
import { AuthShell } from '../components/auth/AuthShell'
import { PasswordInput, PasswordStrength } from '../components/auth/PasswordInput'
import { apiFetch } from '../lib/api'
import { usePageTitle } from '../hooks/usePageTitle'

const TOKEN = /^[a-f0-9]{64}$/

export default function ResetPasswordPage() {
  const { t } = useTranslation()
  usePageTitle(t('auth.resetTitle'))
  const navigate = useNavigate()
  const token = useSearchParams()[0].get('token') ?? ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<{ password?: string; confirm?: string; form?: string }>({})
  const [loading, setLoading] = useState(false)

  if (!TOKEN.test(token)) {
    return (
      <AuthShell title={t('auth.resetInvalidTitle')} subtitle={t('auth.resetInvalidText')}>
        <Button asChild><Link to="/forgot-password">{t('auth.resetRequestNew')}</Link></Button>
      </AuthShell>
    )
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const next: typeof errors = {}
    if (password.length < 8) next.password = t('auth.passwordShort')
    if (confirm !== password) next.confirm = t('auth.passwordMismatch')
    setErrors(next)
    if (Object.keys(next).length) return
    setLoading(true)
    try {
      await apiFetch('/api/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, password }) })
      navigate('/login?reset=1', { replace: true })
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : t('common.loadError') })
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell title={t('auth.resetTitle')} subtitle={t('auth.resetSubtitle')}>
      <form onSubmit={submit} noValidate className="grid gap-4">
        {errors.form && <p role="alert" className="rounded-md bg-danger-soft px-4 py-3 text-sm font-medium text-danger">{errors.form}</p>}
        <FormField label={t('auth.newPassword')} error={errors.password} hint={t('auth.passwordHint')}>
          <PasswordInput autoComplete="new-password" autoFocus value={password} onChange={e => setPassword(e.target.value)} />
        </FormField>
        <PasswordStrength password={password} />
        <FormField label={t('auth.confirmPassword')} error={errors.confirm}>
          <PasswordInput autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} />
        </FormField>
        <Button type="submit" size="lg" loading={loading}>{t('auth.resetButton')}</Button>
      </form>
    </AuthShell>
  )
}
