import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

interface Section { title: string; content: string }

// Privacy and Terms share this layout; their text lives in the locale files under legal.<page>
export default function LegalPage({ page }: { page: 'privacy' | 'terms' }) {
  const { t, i18n } = useTranslation()
  const isRTL = i18n.language?.startsWith('ar')
  const sections = t(`legal.${page}.sections`, { returnObjects: true }) as Section[]

  useEffect(() => { document.title = `${t(`legal.${page}.title`)} | SouQna` }, [t, page])

  return (
    <div dir={isRTL ? 'rtl' : 'ltr'} style={{ backgroundColor: '#F7F2E8', minHeight: '100vh' }}>
      <div style={{ backgroundColor: '#2D4A1E', padding: '48px 24px' }}>
        <div style={{ maxWidth: '760px', margin: '0 auto' }}>
          <h1 style={{ color: '#F7F2E8', fontFamily: 'Georgia, serif', fontSize: '36px', fontWeight: '700', marginBottom: '8px' }}>{t(`legal.${page}.title`)}</h1>
          <p style={{ color: 'rgba(247,242,232,0.65)', fontSize: '14px' }}>{t('legal.lastUpdated')}</p>
        </div>
      </div>

      <div style={{ maxWidth: '760px', margin: '0 auto', padding: '48px 24px' }}>
        <div style={{ backgroundColor: '#EBF2DE', borderRadius: '12px', padding: '20px 24px', marginBottom: '36px', border: '1px solid #c8d8a8' }}>
          <p style={{ fontSize: '15px', color: '#2D4A1E', lineHeight: '1.7', margin: 0 }}>{t(`legal.${page}.intro`)}</p>
        </div>

        {Array.isArray(sections) && sections.map((s, i) => (
          <section key={s.title} style={{ marginBottom: '32px' }}>
            <h2 style={{ fontFamily: 'Georgia, serif', fontSize: '20px', fontWeight: '700', color: '#1A2E0E', marginBottom: '12px' }}>
              {i + 1}. {s.title}
            </h2>
            <div style={{ fontSize: '15px', color: '#4a5a3e', lineHeight: '1.8', whiteSpace: 'pre-line' }}>{s.content}</div>
            {i < sections.length - 1 && <div style={{ borderBottom: '1px solid #e0dbd0', marginTop: '28px' }} />}
          </section>
        ))}

        <div style={{ marginTop: '48px', textAlign: 'center' }}>
          <p style={{ fontSize: '14px', color: '#7a8a6e', marginBottom: '16px' }}>{t('legal.questions')}</p>
          <Link to="/contact" style={{ backgroundColor: '#2D4A1E', color: '#fff', borderRadius: '8px', padding: '12px 28px', fontSize: '14px', fontWeight: '600', textDecoration: 'none', display: 'inline-block' }}>
            {t('contact.title')}
          </Link>
        </div>
      </div>
    </div>
  )
}
