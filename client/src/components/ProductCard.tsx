import { useState } from 'react'
import type React from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useCartStore } from '../store/cartStore'
import { toCartProduct } from '../lib/cart'
import type { Product } from '../types/database.types'

export function Stars({ rating, size = 12 }: { rating: number; size?: number }) {
  return (
    <span aria-label={`${rating.toFixed(1)} / 5`}>
      {[1, 2, 3, 4, 5].map(i => (
        <span key={i} style={{ color: i <= Math.round(rating) ? '#f59e0b' : '#d4cfc0', fontSize: `${size}px` }}>★</span>
      ))}
    </span>
  )
}

export default function ProductCardView({ product }: { product: Product }) {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const addItem = useCartStore(s => s.addItem)
  const [added, setAdded] = useState(false)

  const image = product.primary_image
    || product.product_images?.find(img => img.is_primary)?.image_url
    || product.product_images?.[0]?.image_url
  const vendor = product.vendor || product.vendors
  const onSale = product.compare_price != null && product.compare_price > product.price
  const outOfStock = product.stock <= 0

  const handleAdd = (e: React.MouseEvent) => {
    e.stopPropagation()
    const item = toCartProduct(product)
    if (!item || outOfStock) return
    addItem(item, 1, null)
    setAdded(true)
    setTimeout(() => setAdded(false), 1500)
  }

  return (
    <div
      role="link"
      tabIndex={0}
      onClick={() => navigate(`/product/${product.slug}`)}
      onKeyDown={e => { if (e.key === 'Enter') navigate(`/product/${product.slug}`) }}
      style={{ backgroundColor: '#fff', border: '1.5px solid #e0dbd0', borderRadius: '14px', overflow: 'hidden', cursor: 'pointer', transition: 'all 0.2s', display: 'flex', flexDirection: 'column' }}
      onMouseEnter={e => {
        e.currentTarget.style.transform = 'translateY(-4px)'
        e.currentTarget.style.boxShadow = '0 8px 28px rgba(0,0,0,0.09)'
        e.currentTarget.style.borderColor = '#5C8A2E'
      }}
      onMouseLeave={e => {
        e.currentTarget.style.transform = 'translateY(0)'
        e.currentTarget.style.boxShadow = 'none'
        e.currentTarget.style.borderColor = '#e0dbd0'
      }}
    >
      <div style={{ aspectRatio: '4 / 3', backgroundColor: '#EBF2DE', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '56px', position: 'relative', overflow: 'hidden' }}>
        {image
          ? <img src={image} alt={product.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} loading="lazy" />
          : '🛍️'}
        {onSale && (
          <span style={{ position: 'absolute', top: '8px', insetInlineStart: '8px', backgroundColor: '#ef4444', color: '#fff', fontSize: '11px', fontWeight: '700', padding: '3px 8px', borderRadius: '6px' }}>
            -{Math.round(100 - (product.price / (product.compare_price as number)) * 100)}%
          </span>
        )}
        {outOfStock && (
          <span style={{ position: 'absolute', bottom: '8px', insetInlineStart: '8px', backgroundColor: 'rgba(26,46,14,0.85)', color: '#fff', fontSize: '11px', fontWeight: '700', padding: '3px 8px', borderRadius: '6px' }}>
            {t('products.outOfStock')}
          </span>
        )}
      </div>
      <div style={{ padding: '14px', display: 'flex', flexDirection: 'column', flex: 1 }}>
        {vendor && (
          <p style={{ fontSize: '11px', fontWeight: '600', color: '#5C8A2E', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '4px' }}>
            {vendor.store_name}
          </p>
        )}
        <h3 style={{ fontSize: '15px', fontWeight: '600', color: '#1A2E0E', marginBottom: '6px', lineHeight: '1.3', fontFamily: 'Georgia, serif' }}>
          {product.name}
        </h3>
        {product.short_description && (
          <p style={{ fontSize: '13px', color: '#7a8a6e', marginBottom: '10px', lineHeight: '1.5', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
            {product.short_description}
          </p>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '14px' }}>
          <Stars rating={Number(product.rating) || 0} />
          <span style={{ fontSize: '12px', color: '#7a8a6e' }}>({product.total_reviews || 0})</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 'auto', gap: '8px' }}>
          <div>
            <span style={{ fontSize: '20px', fontWeight: '700', color: '#1A2E0E', fontFamily: 'Georgia, serif' }}>
              ${Number(product.price).toFixed(2)}
            </span>
            {onSale && (
              <span style={{ fontSize: '13px', color: '#9ca3af', textDecoration: 'line-through', marginInlineStart: '6px' }}>
                ${Number(product.compare_price).toFixed(2)}
              </span>
            )}
          </div>
          <button
            onClick={handleAdd}
            disabled={outOfStock}
            style={{
              backgroundColor: outOfStock ? '#c8c2b4' : added ? '#5C8A2E' : '#2D4A1E',
              color: '#fff', border: 'none', borderRadius: '8px', padding: '9px 16px', fontSize: '13px',
              fontWeight: '600', cursor: outOfStock ? 'not-allowed' : 'pointer', transition: 'background-color 0.2s', flexShrink: 0,
            }}
          >
            {added ? t('products.added') : t('products.addToCart')}
          </button>
        </div>
      </div>
    </div>
  )
}
