import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { apiFetch } from '../../lib/api'
import { Spinner } from '../ui'

interface VendorAnalyticsData {
  totalOrders: number
  openItems: number
  pendingItems: number
  deliveredRevenue: number
  openRevenue: number
  unitsSold: number
  activeProducts: number
  totalProducts: number
  rating: number
  totalReviews: number
  salesByDay: { day: string; revenue: number; items: number }[]
  topProducts: { id: string; name: string; slug: string; totalSold: number; price: number; stock: number; rating: number; totalReviews: number }[]
}

const card: React.CSSProperties = { backgroundColor: '#fff', borderRadius: 14, border: '1.5px solid #e0dbd0', padding: 20 }
const label: React.CSSProperties = { fontSize: 11, fontWeight: 700, color: '#7a8a6e', textTransform: 'uppercase', letterSpacing: '0.06em', margin: '0 0 12px' }

export default function VendorAnalytics({ onOpenOrders }: { onOpenOrders: () => void }) {
  const { t, i18n } = useTranslation()
  const isRTL = i18n.language?.startsWith('ar')
  const [data, setData] = useState<VendorAnalyticsData | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    apiFetch<{ data: VendorAnalyticsData }>('/api/vendor/analytics')
      .then(res => setData(res.data))
      .catch(() => setFailed(true))
  }, [])

  if (failed) return null // e.g. store not active yet; the status banner explains why
  if (!data) return <div style={{ ...card, display: 'flex', justifyContent: 'center', marginBottom: 20 }}><Spinner size={24} /></div>

  const money = (n: number) => `$${n.toLocaleString(isRTL ? 'ar-LB' : 'en-US', { maximumFractionDigits: 2 })}`
  const maxDay = Math.max(...data.salesByDay.map(d => d.revenue), 1)
  const dayFmt = new Intl.DateTimeFormat(isRTL ? 'ar-LB' : 'en-GB', { day: 'numeric', month: 'short' })
  const tiles = [
    { icon: '💰', value: money(data.deliveredRevenue), text: t('vendorAnalytics.earned') },
    { icon: '⏳', value: money(data.openRevenue), text: t('vendorAnalytics.inProgress') },
    { icon: '🧾', value: data.totalOrders, text: t('vendorAnalytics.orders') },
    { icon: '📦', value: data.unitsSold, text: t('vendorAnalytics.unitsSold') },
  ]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 20 }}>
      {data.pendingItems > 0 && (
        <div style={{ backgroundColor: '#fff8e1', border: '1.5px solid #f59e0b', borderRadius: 12, padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ color: '#92400e', fontWeight: 600, fontSize: 14 }}>🔔 {t('vendorAnalytics.newOrders', { count: data.pendingItems })}</span>
          <button type="button" onClick={onOpenOrders} style={{ backgroundColor: '#f59e0b', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 16px', fontWeight: 700, cursor: 'pointer' }}>
            {t('vendorAnalytics.viewOrders')}
          </button>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
        {tiles.map(tile => (
          <div key={tile.text} style={{ ...card, padding: '16px 18px' }}>
            <div style={{ fontSize: 20, marginBottom: 6 }}>{tile.icon}</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: '#1A2E0E', fontFamily: 'Georgia, serif' }}>{tile.value}</div>
            <div style={{ fontSize: 12, color: '#7a8a6e', marginTop: 2 }}>{tile.text}</div>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
        <div style={card}>
          <p style={label}>{t('vendorAnalytics.last14Days')}</p>
          {data.salesByDay.some(d => d.revenue > 0) ? (
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: 120 }} role="img" aria-label={t('vendorAnalytics.last14Days')}>
              {data.salesByDay.map(d => (
                <div key={d.day} title={`${dayFmt.format(new Date(d.day))}: ${money(d.revenue)}`} style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', height: '100%' }}>
                  <div style={{ height: `${Math.max((d.revenue / maxDay) * 100, d.revenue > 0 ? 4 : 1)}%`, backgroundColor: d.revenue > 0 ? '#5C8A2E' : '#e0dbd0', borderRadius: '4px 4px 0 0' }} />
                </div>
              ))}
            </div>
          ) : (
            <p style={{ color: '#7a8a6e', fontSize: 14, margin: 0 }}>{t('vendorAnalytics.noSales')}</p>
          )}
        </div>

        <div style={card}>
          <p style={label}>{t('vendorAnalytics.topProducts')}</p>
          {data.topProducts.length === 0 ? (
            <p style={{ color: '#7a8a6e', fontSize: 14, margin: 0 }}>{t('vendorAnalytics.noProducts')}</p>
          ) : (
            <ol style={{ margin: 0, paddingInlineStart: 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {data.topProducts.map(p => (
                <li key={p.id} style={{ fontSize: 14, color: '#1A2E0E' }}>
                  <Link to={`/product/${p.slug}`} style={{ color: '#1A2E0E', fontWeight: 600, textDecoration: 'none' }}>{p.name}</Link>
                  <span style={{ color: '#7a8a6e', fontSize: 12 }}>
                    {' · '}{t('vendorAnalytics.sold', { count: p.totalSold })}
                    {' · '}{p.stock > 0 ? t('vendorAnalytics.inStock', { count: p.stock }) : <span style={{ color: '#c62828' }}>{t('vendorAnalytics.outOfStock')}</span>}
                  </span>
                </li>
              ))}
            </ol>
          )}
          <p style={{ fontSize: 12, color: '#7a8a6e', margin: '14px 0 0' }}>
            ⭐ {data.totalReviews ? `${data.rating.toFixed(1)} · ${t('reviews.count', { count: data.totalReviews })}` : t('reviews.none')}
          </p>
        </div>
      </div>
    </div>
  )
}
