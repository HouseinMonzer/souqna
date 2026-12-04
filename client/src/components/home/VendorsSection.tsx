import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { fetchVendors, type VendorType } from '../../api/vendors'
import { Skeleton } from '../ui'

function VendorsSection() {
  const navigate = useNavigate()
  const { t, i18n } = useTranslation()
  const isRTL = i18n.language?.startsWith('ar')
  const [vendors, setVendors] = useState<VendorType[] | null>(null)

  useEffect(() => {
    fetchVendors()
      .then(list => setVendors([...list].sort((a, b) => b.rating - a.rating || b.sales - a.sales).slice(0, 4)))
      .catch(() => setVendors([]))
  }, [])

  if (vendors && vendors.length === 0) return null

  return (
    <section style={{ padding: '0 24px 48px' }} dir={isRTL ? 'rtl' : 'ltr'}>
      <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '24px' }}>
          <h2 style={{ fontSize: '22px', fontWeight: '700', color: '#1A2E0E', fontFamily: 'Georgia, serif' }}>{t('vendors.title')}</h2>
          <button onClick={() => navigate('/vendors')} style={{ background: 'none', border: 'none', fontSize: '14px', color: '#5C8A2E', cursor: 'pointer', fontWeight: '600' }}>
            {t('vendors.viewAll')}
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '14px' }}>
          {vendors === null
            ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} height={80} borderRadius={12} />)
            : vendors.map(v => (
              <button
                key={v.id}
                onClick={() => navigate(`/vendors/${v.slug}`)}
                style={{ backgroundColor: '#fff', border: '1.5px solid #e0dbd0', borderRadius: '12px', padding: '18px', display: 'flex', alignItems: 'center', gap: '14px', cursor: 'pointer', transition: 'all 0.2s', textAlign: 'start', font: 'inherit' }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = v.color; e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 6px 20px rgba(0,0,0,0.08)' }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = '#e0dbd0'; e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = 'none' }}
              >
                <div style={{ width: '44px', height: '44px', borderRadius: '50%', backgroundColor: v.color, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '700', fontSize: '14px', flexShrink: 0, overflow: 'hidden' }}>
                  {v.logoUrl ? <img src={v.logoUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : v.initials}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: '600', fontSize: '15px', color: '#1A2E0E', fontFamily: 'Georgia, serif', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{v.name}</div>
                  <div style={{ fontSize: '12px', color: '#7a8a6e', marginTop: '3px' }}>
                    {v.category}{v.rating > 0 ? ` · ${v.rating.toFixed(1)} ★` : ''} · {t('vendors.productCount', { count: v.products })}
                  </div>
                </div>
              </button>
            ))}
        </div>
      </div>
    </section>
  )
}

export default VendorsSection
