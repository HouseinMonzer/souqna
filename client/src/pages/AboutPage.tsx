import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { formatCount, useSiteStats } from '../hooks/useSiteStats'

const VALUES = [
  { key: 'trust', icon: '🤝' },
  { key: 'local', icon: '🌿' },
  { key: 'cash', icon: '💵' },
  { key: 'community', icon: '💚' },
] as const

const primaryBtn: React.CSSProperties = { backgroundColor: '#5C8A2E', color: '#fff', borderRadius: '8px', padding: '13px 28px', fontSize: '15px', fontWeight: '600', textDecoration: 'none', display: 'inline-block' }
const ghostBtn: React.CSSProperties = { backgroundColor: 'transparent', color: '#F7F2E8', border: '1.5px solid rgba(255,255,255,0.4)', borderRadius: '8px', padding: '12px 28px', fontSize: '15px', fontWeight: '500', textDecoration: 'none', display: 'inline-block' }

function AboutPage() {
  const { t, i18n } = useTranslation()
  const isRTL = i18n.language?.startsWith('ar')
  const stats = useSiteStats()

  useEffect(() => { document.title = `${t('about.title')} | SouQna` }, [t])

  const numbers = [
    { num: stats ? formatCount(stats.vendors) : '—', label: t('stats.vendors') },
    { num: stats ? formatCount(stats.products) : '—', label: t('stats.products') },
    { num: stats ? formatCount(stats.customers) : '—', label: t('stats.customers') },
    { num: stats ? formatCount(stats.orders) : '—', label: t('about.ordersPlaced') },
  ]

  return (
    <div dir={isRTL ? 'rtl' : 'ltr'} style={{ backgroundColor: '#F7F2E8', minHeight: '100vh' }}>
      <div style={{ backgroundColor: '#2D4A1E', padding: '64px 24px', textAlign: 'center' }}>
        <p style={{ color: '#A3C46C', fontSize: '12px', fontWeight: '700', letterSpacing: '0.14em', textTransform: 'uppercase', marginBottom: '12px' }}>
          🇱🇧 {t('about.eyebrow')}
        </p>
        <h1 style={{ color: '#F7F2E8', fontFamily: 'Georgia, serif', fontSize: 'clamp(32px, 5vw, 52px)', fontWeight: '700', marginBottom: '20px', lineHeight: '1.2' }}>
          {t('about.heading')}
        </h1>
        <p style={{ color: 'rgba(247,242,232,0.75)', fontSize: '18px', maxWidth: '580px', margin: '0 auto 32px', lineHeight: '1.7' }}>
          {t('about.intro')}
        </p>
        <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link to="/shop" style={primaryBtn}>{t('about.browse')} {isRTL ? '←' : '→'}</Link>
          <Link to="/register" style={ghostBtn}>{t('about.becomeVendor')}</Link>
        </div>
      </div>

      <div style={{ backgroundColor: '#fff', borderBottom: '1px solid #e0dbd0' }}>
        <div style={{ maxWidth: '900px', margin: '0 auto', padding: '32px 24px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '24px', textAlign: 'center' }}>
          {numbers.map(s => (
            <div key={s.label}>
              <div style={{ fontFamily: 'Georgia, serif', fontSize: '36px', fontWeight: '700', color: '#2D4A1E' }}>{s.num}</div>
              <div style={{ fontSize: '14px', color: '#7a8a6e', marginTop: '4px' }}>{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ maxWidth: '900px', margin: '0 auto', padding: '64px 24px' }}>
        <div style={{ textAlign: 'center', marginBottom: '64px' }}>
          <h2 style={{ fontFamily: 'Georgia, serif', fontSize: '32px', fontWeight: '700', color: '#1A2E0E', marginBottom: '20px' }}>
            {t('about.missionTitle')}
          </h2>
          <p style={{ fontSize: '17px', color: '#4a5a3e', lineHeight: '1.8', maxWidth: '680px', margin: '0 auto' }}>{t('about.mission1')}</p>
          <p style={{ fontSize: '17px', color: '#4a5a3e', lineHeight: '1.8', maxWidth: '680px', margin: '20px auto 0' }}>{t('about.mission2')}</p>
        </div>

        <h2 style={{ fontFamily: 'Georgia, serif', fontSize: '28px', fontWeight: '700', color: '#1A2E0E', marginBottom: '32px', textAlign: 'center' }}>
          {t('about.valuesTitle')}
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '20px', marginBottom: '64px' }}>
          {VALUES.map(v => (
            <div key={v.key} style={{ backgroundColor: '#fff', borderRadius: '16px', border: '1.5px solid #e0dbd0', padding: '28px 20px', textAlign: 'center' }}>
              <div style={{ fontSize: '36px', marginBottom: '12px' }}>{v.icon}</div>
              <h3 style={{ fontFamily: 'Georgia, serif', fontSize: '18px', fontWeight: '700', color: '#1A2E0E', marginBottom: '10px' }}>{t(`about.values.${v.key}.title`)}</h3>
              <p style={{ fontSize: '14px', color: '#7a8a6e', lineHeight: '1.6' }}>{t(`about.values.${v.key}.desc`)}</p>
            </div>
          ))}
        </div>

        <div style={{ backgroundColor: '#2D4A1E', borderRadius: '20px', padding: '48px 32px', textAlign: 'center' }}>
          <h2 style={{ fontFamily: 'Georgia, serif', fontSize: '28px', fontWeight: '700', color: '#F7F2E8', marginBottom: '12px' }}>
            {t('about.ctaTitle')}
          </h2>
          <p style={{ color: 'rgba(247,242,232,0.75)', fontSize: '16px', marginBottom: '24px' }}>{t('about.ctaBody')}</p>
          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/shop" style={primaryBtn}>{t('about.shopNow')}</Link>
            <Link to="/contact" style={ghostBtn}>{t('contact.title')}</Link>
          </div>
        </div>
      </div>
    </div>
  )
}

export default AboutPage
