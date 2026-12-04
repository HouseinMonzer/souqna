import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useIsMobile } from '../hooks/useMediaQuery'
import { accountService, getPublicSettings, type PublicSettings } from '../api/account'
import { useAuthStore } from '../store/authStore'
import { Spinner } from '../components/ui'

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '11px 14px', borderRadius: '8px',
  border: '1.5px solid #e0dbd0', fontSize: '14px', color: '#1A2E0E',
  outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit', backgroundColor: '#fff',
}
const labelStyle: React.CSSProperties = {
  display: 'block', fontSize: '13px', fontWeight: '600', color: '#1A2E0E', marginBottom: '6px',
}

function ContactPage() {
  const { t, i18n } = useTranslation()
  const isRTL = i18n.language?.startsWith('ar')
  const isMobile = useIsMobile()
  const user = useAuthStore(s => s.user)
  const [settings, setSettings] = useState<PublicSettings | null>(null)
  const [form, setForm] = useState({ name: user?.profile?.full_name || '', email: user?.email || '', subject: '', message: '' })
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { document.title = `${t('contact.title')} | SouQna` }, [t])
  useEffect(() => { getPublicSettings().then(setSettings).catch(() => {}) }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (form.name.trim().length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) { setError(t('contact.fillRequired')); return }
    if (form.message.trim().length < 10) { setError(t('contact.messageTooShort')); return }
    setSending(true)
    setError('')
    try {
      await accountService.sendContact({
        name: form.name.trim(),
        email: form.email.trim(),
        subject: form.subject.trim() || undefined,
        message: form.message.trim(),
      })
      setSent(true)
      setForm(f => ({ ...f, subject: '', message: '' }))
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.loadError'))
    } finally {
      setSending(false)
    }
  }

  const whatsapp = settings?.contactPhone?.replace(/[^\d]/g, '')
  const info = [
    settings?.contactAddress && { icon: '📍', label: t('contact.location'), value: settings.contactAddress },
    settings?.contactEmail && { icon: '📧', label: t('auth.email'), value: settings.contactEmail, href: `mailto:${settings.contactEmail}`, ltr: true },
    settings?.contactPhone && { icon: '📞', label: t('checkout.phone'), value: settings.contactPhone, href: `tel:${settings.contactPhone.replace(/\s+/g, '')}`, ltr: true },
    { icon: '🕐', label: t('contact.hours'), value: t('contact.hoursValue') },
  ].filter(Boolean) as { icon: string; label: string; value: string; href?: string; ltr?: boolean }[]

  const field = (key: keyof typeof form) => ({
    id: `contact-${key}`,
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm(f => ({ ...f, [key]: e.target.value })),
    onFocus: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => { e.currentTarget.style.borderColor = '#5C8A2E' },
    onBlur: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => { e.currentTarget.style.borderColor = '#e0dbd0' },
  })

  return (
    <div dir={isRTL ? 'rtl' : 'ltr'} style={{ backgroundColor: '#F7F2E8', minHeight: '100vh' }}>
      <div style={{ backgroundColor: '#2D4A1E', padding: '48px 24px', textAlign: 'center' }}>
        <h1 style={{ color: '#F7F2E8', fontFamily: 'Georgia, serif', fontSize: '36px', fontWeight: '700', marginBottom: '10px' }}>
          {t('contact.title')}
        </h1>
        <p style={{ color: 'rgba(247,242,232,0.7)', fontSize: '16px' }}>{t('contact.subtitle')}</p>
      </div>

      <div style={{ maxWidth: '900px', margin: '0 auto', padding: '48px 24px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1.6fr', gap: isMobile ? '28px' : '40px', alignItems: 'start' }}>
          <div>
            <h2 style={{ fontFamily: 'Georgia, serif', fontSize: '22px', fontWeight: '700', color: '#1A2E0E', marginBottom: '24px' }}>
              {t('contact.info')}
            </h2>
            {!settings ? <Spinner size={22} /> : info.map(c => (
              <div key={c.label} style={{ display: 'flex', gap: '14px', marginBottom: '20px' }}>
                <div style={{ width: '44px', height: '44px', backgroundColor: '#EBF2DE', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px', flexShrink: 0 }}>
                  {c.icon}
                </div>
                <div>
                  <div style={{ fontSize: '12px', fontWeight: '700', color: '#5C8A2E', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '2px' }}>{c.label}</div>
                  {c.href
                    ? <a href={c.href} dir={c.ltr ? 'ltr' : undefined} style={{ fontSize: '15px', color: '#1A2E0E', textDecoration: 'none' }}>{c.value}</a>
                    : <div style={{ fontSize: '15px', color: '#1A2E0E' }}>{c.value}</div>}
                </div>
              </div>
            ))}

            {whatsapp && (
              <div style={{ marginTop: '32px', padding: '16px', backgroundColor: '#EBF2DE', borderRadius: '12px' }}>
                <p style={{ fontSize: '14px', fontWeight: '600', color: '#2D4A1E', marginBottom: '8px' }}>{t('contact.whatsappTitle')}</p>
                <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', backgroundColor: '#25D366', color: '#fff', textDecoration: 'none', padding: '10px 18px', borderRadius: '8px', fontSize: '14px', fontWeight: '600' }}>
                  💬 {t('contact.whatsappButton')}
                </a>
              </div>
            )}
          </div>

          <div style={{ backgroundColor: '#fff', borderRadius: '16px', border: '1.5px solid #e0dbd0', padding: isMobile ? '22px' : '32px' }}>
            {sent ? (
              <div role="status" style={{ textAlign: 'center', padding: '32px 0' }}>
                <div style={{ fontSize: '56px', marginBottom: '16px' }}>✅</div>
                <h3 style={{ fontFamily: 'Georgia, serif', fontSize: '22px', color: '#1A2E0E', marginBottom: '10px' }}>{t('contact.sentTitle')}</h3>
                <p style={{ fontSize: '15px', color: '#4a5a3e' }}>{t('contact.sentBody')}</p>
                <button type="button" onClick={() => setSent(false)} style={{ marginTop: '20px', padding: '10px 24px', backgroundColor: '#2D4A1E', color: '#fff', border: 'none', borderRadius: '8px', fontSize: '14px', fontWeight: '600', cursor: 'pointer' }}>
                  {t('contact.sendAnother')}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <h2 style={{ fontFamily: 'Georgia, serif', fontSize: '20px', fontWeight: '700', color: '#1A2E0E', marginBottom: '4px' }}>
                  {t('contact.formTitle')}
                </h2>
                {error && <p role="alert" style={{ color: '#c62828', backgroundColor: '#fce4ec', padding: '10px 14px', borderRadius: '8px', margin: 0, fontSize: '14px' }}>{error}</p>}
                <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label htmlFor="contact-name" style={labelStyle}>{t('contact.name')} *</label>
                    <input autoComplete="name" maxLength={100} style={inputStyle} {...field('name')} />
                  </div>
                  <div>
                    <label htmlFor="contact-email" style={labelStyle}>{t('auth.email')} *</label>
                    <input type="email" autoComplete="email" maxLength={200} dir="ltr" style={inputStyle} {...field('email')} />
                  </div>
                </div>
                <div>
                  <label htmlFor="contact-subject" style={labelStyle}>{t('contact.subject')}</label>
                  <input maxLength={150} placeholder={t('contact.subjectPlaceholder')} style={inputStyle} {...field('subject')} />
                </div>
                <div>
                  <label htmlFor="contact-message" style={labelStyle}>{t('contact.message')} *</label>
                  <textarea rows={5} maxLength={5000} placeholder={t('contact.messagePlaceholder')} style={{ ...inputStyle, resize: 'vertical' }} {...field('message')} />
                </div>
                <button type="submit" disabled={sending} style={{ backgroundColor: sending ? '#7a8a6e' : '#2D4A1E', color: '#fff', border: 'none', borderRadius: '10px', padding: '14px', fontSize: '15px', fontWeight: '600', cursor: sending ? 'wait' : 'pointer' }}>
                  {sending ? t('common.loading') : `${t('contact.send')} ${isRTL ? '←' : '→'}`}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default ContactPage
