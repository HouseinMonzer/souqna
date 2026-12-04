import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

function NotFoundPage() {
  const { t, i18n } = useTranslation()
  const isRTL = i18n.language?.startsWith('ar')

  useEffect(() => {
    document.title = `${t('notFound.title')} | SouQna`
  }, [t])

  return (
    <div dir={isRTL ? 'rtl' : 'ltr'} style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '48px 24px' }}>
      <div style={{ textAlign: 'center', maxWidth: '440px' }}>
        <p style={{ fontFamily: 'Georgia, serif', fontSize: '72px', fontWeight: 700, color: '#5C8A2E', margin: 0, lineHeight: 1 }}>404</p>
        <h1 style={{ fontFamily: 'Georgia, serif', fontSize: '26px', color: '#1A2E0E', margin: '16px 0 8px' }}>{t('notFound.title')}</h1>
        <p style={{ color: '#7a8a6e', fontSize: '15px', marginBottom: '24px' }}>{t('notFound.message')}</p>
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link to="/" style={{ backgroundColor: '#2D4A1E', color: '#fff', padding: '11px 22px', borderRadius: '8px', textDecoration: 'none', fontWeight: 600, fontSize: '14px' }}>
            {t('nav.home')}
          </Link>
          <Link to="/shop" style={{ border: '1.5px solid #e0dbd0', color: '#1A2E0E', padding: '11px 22px', borderRadius: '8px', textDecoration: 'none', fontWeight: 600, fontSize: '14px', backgroundColor: '#fff' }}>
            {t('nav.shop')}
          </Link>
        </div>
      </div>
    </div>
  )
}

export default NotFoundPage
