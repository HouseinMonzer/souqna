import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { apiFetch } from '../../lib/api'
import { Skeleton } from '../ui'
import type { Category } from '../../types/database.types'

type CategoryWithCount = Category & { product_count?: number }

// A friendly icon per category, picked from words in its name
const ICONS: Array<[RegExp, string]> = [
  [/olive/i, '🫒'], [/sweet|dessert/i, '🍯'], [/spice/i, '🌶️'], [/food|grocer/i, '🥙'],
  [/cloth|fashion|wear/i, '👗'], [/craft|hand/i, '🧺'], [/electro|tech/i, '💻'],
  [/home|garden/i, '🏡'], [/beauty|soap|care/i, '✨'], [/organic/i, '🌿'], [/book/i, '📚'],
]
const iconFor = (name: string) => ICONS.find(([re]) => re.test(name))?.[1] || '🛍️'

function CategoriesSection() {
  const navigate = useNavigate()
  const { t, i18n } = useTranslation()
  const isRTL = i18n.language?.startsWith('ar')
  const [categories, setCategories] = useState<CategoryWithCount[] | null>(null)

  useEffect(() => {
    apiFetch<{ data: CategoryWithCount[] }>('/api/categories')
      .then(({ data }) => setCategories((data || []).filter(c => (c.product_count ?? 1) > 0).slice(0, 8)))
      .catch(() => setCategories([]))
  }, [])

  if (categories && categories.length === 0) return null

  return (
    <section style={{ padding: '48px 24px' }} dir={isRTL ? 'rtl' : 'ltr'}>
      <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '24px' }}>
          <h2 style={{ fontSize: '22px', fontWeight: '700', color: '#1A2E0E', fontFamily: 'Georgia, serif' }}>{t('categories.title')}</h2>
          <button onClick={() => navigate('/shop')} style={{ background: 'none', border: 'none', fontSize: '14px', color: '#5C8A2E', cursor: 'pointer', fontWeight: '600' }}>
            {t('categories.seeAll')}
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '14px' }}>
          {categories === null
            ? Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} height={130} borderRadius={12} />)
            : categories.map(cat => (
              <button
                key={cat.id}
                onClick={() => navigate('/shop?category=' + encodeURIComponent(cat.slug))}
                style={{ backgroundColor: '#fff', border: '1.5px solid #e0dbd0', borderRadius: '12px', padding: '22px 14px', textAlign: 'center', cursor: 'pointer', transition: 'all 0.2s', font: 'inherit' }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = '#5C8A2E'; e.currentTarget.style.transform = 'translateY(-3px)'; e.currentTarget.style.boxShadow = '0 6px 20px rgba(0,0,0,0.08)' }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = '#e0dbd0'; e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = 'none' }}
              >
                <div style={{ width: '48px', height: '48px', borderRadius: '50%', backgroundColor: '#EBF2DE', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px', fontSize: '22px', overflow: 'hidden' }}>
                  {cat.image_url ? <img src={cat.image_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : iconFor(cat.name)}
                </div>
                <div style={{ fontSize: '14px', fontWeight: '600', color: '#1A2E0E', marginBottom: '4px' }}>{cat.name}</div>
                {cat.product_count != null && (
                  <div style={{ fontSize: '12px', color: '#7a8a6e' }}>{t('categories.itemCount', { count: cat.product_count })}</div>
                )}
              </button>
            ))}
        </div>
      </div>
    </section>
  )
}

export default CategoriesSection
