import { useTranslation } from 'react-i18next'
import { formatCount, useSiteStats } from '../../hooks/useSiteStats'

function StatsBar() {
  const { t } = useTranslation()
  const stats = useSiteStats()

  const items = [
    { val: stats ? formatCount(stats.products) : '—', label: t('stats.products') },
    { val: stats ? formatCount(stats.vendors) : '—', label: t('stats.vendors') },
    { val: stats ? formatCount(stats.customers) : '—', label: t('stats.customers') },
    { val: '💵', label: t('stats.cashOnDelivery') },
  ]

  return (
    <div style={{ backgroundColor: '#fff', borderBottom: '1px solid #e0dbd0' }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '0 24px', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)' }}>
        {items.map((s, i) => (
          <div key={s.label} style={{ padding: '20px 0', textAlign: 'center', borderInlineEnd: i < items.length - 1 ? '1px solid #e0dbd0' : 'none' }}>
            <div style={{ fontSize: '22px', fontWeight: '700', color: '#2D4A1E', fontFamily: 'Georgia, serif' }}>{s.val}</div>
            <div style={{ fontSize: '13px', color: '#7a8a6e', marginTop: '2px' }}>{s.label}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default StatsBar
