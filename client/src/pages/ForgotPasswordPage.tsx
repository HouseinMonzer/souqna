import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AuthCard from '../components/AuthCard'
import { alertBox, authButton, authInput, authLabel } from '../lib/authStyles'
import { accountService } from '../api/account'

function ForgotPasswordPage() {
  const { t, i18n } = useTranslation()
  const isRTL = i18n.language?.startsWith('ar')
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { document.title = `${t('password.forgotTitle')} | SouQna` }, [t])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setError(t('password.invalidEmail')); return }
    setBusy(true)
    setError('')
    try {
      await accountService.forgotPassword(email.trim())
      setSent(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.loadError'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthCard dir={isRTL ? 'rtl' : 'ltr'} title={t('password.forgotTitle')} subtitle={sent ? undefined : t('password.forgotSubtitle')}>
      {sent ? (
        <div role="status" style={alertBox('success')}>{t('password.sent', { email: email.trim() })}</div>
      ) : (
        <form onSubmit={submit} noValidate>
          {error && <div role="alert" style={alertBox('error')}>{error}</div>}
          <label htmlFor="email" style={authLabel}>{t('auth.email')}</label>
          <input id="email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} style={{ ...authInput, marginBottom: 18 }} />
          <button type="submit" disabled={busy} style={authButton(busy)}>{busy ? t('common.loading') : t('password.sendLink')}</button>
        </form>
      )}
      <p style={{ textAlign: 'center', fontSize: 14, margin: '20px 0 0' }}>
        <Link to="/login" style={{ color: '#5C8A2E', fontWeight: 700, textDecoration: 'none' }}>{t('password.backToLogin')}</Link>
      </p>
    </AuthCard>
  )
}

export default ForgotPasswordPage
