import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AuthCard from '../components/AuthCard'
import { alertBox, authButton, authInput, authLabel } from '../lib/authStyles'
import { accountService } from '../api/account'

function ResetPasswordPage() {
  const { t, i18n } = useTranslation()
  const isRTL = i18n.language?.startsWith('ar')
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { document.title = `${t('password.resetTitle')} | SouQna` }, [t])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password.length < 8) { setError(t('password.tooShort')); return }
    if (password !== confirm) { setError(t('password.mismatch')); return }
    setBusy(true)
    setError('')
    try {
      await accountService.resetPassword(token, password)
      setDone(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.loadError'))
    } finally {
      setBusy(false)
    }
  }

  const link = (to: string, label: string) => (
    <p style={{ textAlign: 'center', fontSize: 14, margin: '20px 0 0' }}>
      <Link to={to} style={{ color: '#5C8A2E', fontWeight: 700, textDecoration: 'none' }}>{label}</Link>
    </p>
  )

  if (!token) {
    return (
      <AuthCard dir={isRTL ? 'rtl' : 'ltr'} title={t('password.resetTitle')}>
        <div role="alert" style={alertBox('error')}>{t('password.badLink')}</div>
        {link('/forgot-password', t('password.requestNew'))}
      </AuthCard>
    )
  }

  return (
    <AuthCard dir={isRTL ? 'rtl' : 'ltr'} title={t('password.resetTitle')} subtitle={done ? undefined : t('password.resetSubtitle')}>
      {done ? (
        <>
          <div role="status" style={alertBox('success')}>{t('password.changed')}</div>
          <Link to="/login" style={{ ...authButton(false), display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' }}>{t('auth.loginButton')}</Link>
        </>
      ) : (
        <form onSubmit={submit} noValidate>
          {error && <div role="alert" style={alertBox('error')}>{error}</div>}
          <label htmlFor="new-password" style={authLabel}>{t('password.new')}</label>
          <input id="new-password" type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} style={{ ...authInput, marginBottom: 14 }} />
          <label htmlFor="confirm-password" style={authLabel}>{t('password.confirm')}</label>
          <input id="confirm-password" type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} style={{ ...authInput, marginBottom: 18 }} />
          <button type="submit" disabled={busy} style={authButton(busy)}>{busy ? t('common.loading') : t('password.save')}</button>
          {link('/forgot-password', t('password.requestNew'))}
        </form>
      )}
    </AuthCard>
  )
}

export default ResetPasswordPage
