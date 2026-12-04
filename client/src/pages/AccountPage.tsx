import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../store/authStore'
import { accountService } from '../api/account'
import { alertBox, authButton, authInput, authLabel } from '../lib/authStyles'

const card: React.CSSProperties = { backgroundColor: '#fff', borderRadius: 16, border: '1.5px solid #e0dbd0', padding: 24 }
const heading: React.CSSProperties = { fontFamily: 'Georgia, serif', fontSize: 18, color: '#1A2E0E', margin: '0 0 16px' }

type Notice = { kind: 'error' | 'success'; text: string } | null

function AccountPage() {
  const { t, i18n } = useTranslation()
  const isRTL = i18n.language?.startsWith('ar')
  const user = useAuthStore(s => s.user)
  const setUser = useAuthStore(s => s.setUser)

  const [details, setDetails] = useState({
    fullName: user?.profile?.full_name || '',
    phone: user?.profile?.phone || '',
    address: user?.customer?.address || '',
    city: user?.customer?.city || '',
  })
  const [savingDetails, setSavingDetails] = useState(false)
  const [detailsNotice, setDetailsNotice] = useState<Notice>(null)

  const [pw, setPw] = useState({ current: '', next: '', confirm: '' })
  const [savingPw, setSavingPw] = useState(false)
  const [pwNotice, setPwNotice] = useState<Notice>(null)

  useEffect(() => { document.title = `${t('account.title')} | SouQna` }, [t])

  const field = (key: keyof typeof details) => ({
    id: `account-${key}`,
    value: details[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setDetails(d => ({ ...d, [key]: e.target.value })),
    style: { ...authInput, marginBottom: 14 },
  })

  const saveDetails = async (e: React.FormEvent) => {
    e.preventDefault()
    if (details.fullName.trim().length < 2) { setDetailsNotice({ kind: 'error', text: t('account.nameRequired') }); return }
    setSavingDetails(true)
    setDetailsNotice(null)
    try {
      const updated = await accountService.update({
        fullName: details.fullName.trim(),
        phone: details.phone.trim() || null,
        address: details.address.trim() || null,
        city: details.city.trim() || null,
      })
      setUser(updated)
      setDetailsNotice({ kind: 'success', text: t('account.saved') })
    } catch (err) {
      setDetailsNotice({ kind: 'error', text: err instanceof Error ? err.message : t('common.loadError') })
    } finally {
      setSavingDetails(false)
    }
  }

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (pw.next.length < 8) { setPwNotice({ kind: 'error', text: t('password.tooShort') }); return }
    if (pw.next !== pw.confirm) { setPwNotice({ kind: 'error', text: t('password.mismatch') }); return }
    setSavingPw(true)
    setPwNotice(null)
    try {
      await accountService.changePassword(pw.current, pw.next)
      setPw({ current: '', next: '', confirm: '' })
      setPwNotice({ kind: 'success', text: t('account.passwordChanged') })
    } catch (err) {
      setPwNotice({ kind: 'error', text: err instanceof Error ? err.message : t('common.loadError') })
    } finally {
      setSavingPw(false)
    }
  }

  if (!user) return null
  const role = user.profile?.role

  return (
    <div dir={isRTL ? 'rtl' : 'ltr'} style={{ backgroundColor: '#F7F2E8', minHeight: '100vh' }}>
      <div style={{ backgroundColor: '#2D4A1E', padding: '32px 24px' }}>
        <div style={{ maxWidth: 900, margin: '0 auto' }}>
          <h1 style={{ color: '#F7F2E8', fontFamily: 'Georgia, serif', fontSize: 28, margin: 0 }}>{t('account.title')}</h1>
          <p style={{ color: 'rgba(247,242,232,0.65)', fontSize: 14, marginTop: 6 }} dir="ltr">{user.email}</p>
        </div>
      </div>

      <div style={{ maxWidth: 900, margin: '0 auto', padding: '28px 24px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20, alignItems: 'start' }}>
        <form onSubmit={saveDetails} noValidate style={card}>
          <h2 style={heading}>{t('account.details')}</h2>
          {detailsNotice && <div role={detailsNotice.kind === 'error' ? 'alert' : 'status'} style={alertBox(detailsNotice.kind)}>{detailsNotice.text}</div>}
          <label htmlFor="account-fullName" style={authLabel}>{t('auth.fullName')}</label>
          <input autoComplete="name" maxLength={100} {...field('fullName')} />
          <label htmlFor="account-phone" style={authLabel}>{t('checkout.phone')}</label>
          <input type="tel" autoComplete="tel" maxLength={30} dir="ltr" {...field('phone')} />
          <p style={{ fontSize: 13, fontWeight: 700, color: '#5C8A2E', margin: '6px 0 10px' }}>{t('account.deliveryAddress')}</p>
          <label htmlFor="account-address" style={authLabel}>{t('checkout.address')}</label>
          <input autoComplete="street-address" maxLength={300} {...field('address')} />
          <label htmlFor="account-city" style={authLabel}>{t('checkout.city')}</label>
          <input autoComplete="address-level2" maxLength={100} {...field('city')} />
          <button type="submit" disabled={savingDetails} style={{ ...authButton(savingDetails), marginTop: 4 }}>
            {savingDetails ? t('common.loading') : t('account.save')}
          </button>
        </form>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <form onSubmit={savePassword} noValidate style={card}>
            <h2 style={heading}>{t('account.password')}</h2>
            {pwNotice && <div role={pwNotice.kind === 'error' ? 'alert' : 'status'} style={alertBox(pwNotice.kind)}>{pwNotice.text}</div>}
            <label htmlFor="pw-current" style={authLabel}>{t('account.currentPassword')}</label>
            <input id="pw-current" type="password" autoComplete="current-password" value={pw.current} onChange={e => setPw(p => ({ ...p, current: e.target.value }))} style={{ ...authInput, marginBottom: 6 }} />
            <p style={{ fontSize: 12, color: '#7a8a6e', margin: '0 0 14px' }}>{t('account.currentPasswordHint')}</p>
            <label htmlFor="pw-new" style={authLabel}>{t('password.new')}</label>
            <input id="pw-new" type="password" autoComplete="new-password" value={pw.next} onChange={e => setPw(p => ({ ...p, next: e.target.value }))} style={{ ...authInput, marginBottom: 14 }} />
            <label htmlFor="pw-confirm" style={authLabel}>{t('password.confirm')}</label>
            <input id="pw-confirm" type="password" autoComplete="new-password" value={pw.confirm} onChange={e => setPw(p => ({ ...p, confirm: e.target.value }))} style={{ ...authInput, marginBottom: 18 }} />
            <button type="submit" disabled={savingPw} style={authButton(savingPw)}>{savingPw ? t('common.loading') : t('password.save')}</button>
          </form>

          <div style={card}>
            <h2 style={heading}>{t('account.shortcuts')}</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <Link to="/orders" style={{ color: '#2D4A1E', fontWeight: 600, textDecoration: 'none' }}>📦 {t('orders.myOrders')}</Link>
              {role === 'vendor' && <Link to="/dashboard" style={{ color: '#2D4A1E', fontWeight: 600, textDecoration: 'none' }}>🏪 {t('account.vendorDashboard')}</Link>}
              {role === 'admin' && <Link to="/admin" style={{ color: '#2D4A1E', fontWeight: 600, textDecoration: 'none' }}>🛠 {t('account.adminPanel')}</Link>}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default AccountPage
