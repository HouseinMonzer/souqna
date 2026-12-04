import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { productService } from '../../api/products'
import { ProductCardSkeleton } from '../ui'
import ProductCardView from '../ProductCard'
import type { Product } from '../../types/database.types'

function ProductsSection() {
  const navigate = useNavigate()
  const { t, i18n } = useTranslation()
  const isRTL = i18n.language?.startsWith('ar')
  const [products, setProducts] = useState<Product[] | null>(null)

  useEffect(() => {
    // Featured first; fall back to the newest products if none are featured
    productService.getAll(1, 8, { featured: 'true' })
      .then(res => res.data.length ? res : productService.getAll(1, 8))
      .then(res => setProducts(res.data))
      .catch(() => setProducts([]))
  }, [])

  if (products && products.length === 0) return null

  return (
    <section style={{ padding: '0 24px 48px' }} dir={isRTL ? 'rtl' : 'ltr'}>
      <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '24px' }}>
          <h2 style={{ fontSize: '22px', fontWeight: '700', color: '#1A2E0E', fontFamily: 'Georgia, serif' }}>{t('products.featured')}</h2>
          <button onClick={() => navigate('/shop')} style={{ background: 'none', border: 'none', fontSize: '14px', color: '#5C8A2E', cursor: 'pointer', fontWeight: '600' }}>
            {t('products.viewAll')}
          </button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '20px' }}>
          {products === null
            ? Array.from({ length: 4 }).map((_, i) => <ProductCardSkeleton key={i} />)
            : products.map(p => <ProductCardView key={p.id} product={p} />)}
        </div>
      </div>
    </section>
  )
}

export default ProductsSection
