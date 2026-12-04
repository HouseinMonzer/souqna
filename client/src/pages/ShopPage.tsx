import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { apiFetch } from '../lib/api'
import { productService } from '../api/products'
import type { Product } from '../types/database.types'
import { categoryLabel, type CategoryWithCount } from '../lib/categories'
import { ProductCardSkeleton } from '../components/ui'
import ProductCardView from '../components/ProductCard'

const PAGE_SIZE = 24

const fieldStyle: React.CSSProperties = {
  padding: '10px 14px', borderRadius: '8px', border: '1.5px solid #e0dbd0',
  backgroundColor: '#fff', fontSize: '14px', color: '#1A2E0E', outline: 'none', boxSizing: 'border-box',
}

function ShopPage() {
  const { t, i18n } = useTranslation()
  const isRTL = i18n.language?.startsWith('ar')
  const [params, setParams] = useSearchParams()

  // The URL is the source of truth for filters, so links like /shop?category=food work.
  const search = params.get('search') || ''
  const category = params.get('category') || ''
  const sort = params.get('sort') || 'default'
  const minPrice = params.get('minPrice') || ''
  const maxPrice = params.get('maxPrice') || ''
  const page = Math.max(Number(params.get('page')) || 1, 1)

  const [searchInput, setSearchInput] = useState(search)
  const [products, setProducts] = useState<Product[]>([])
  const [total, setTotal] = useState(0)
  const [categories, setCategories] = useState<CategoryWithCount[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)

  const updateParams = (changes: Record<string, string | null>, resetPage = true) => {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([key, value]) => {
      if (value) next.set(key, value)
      else next.delete(key)
    })
    if (resetPage) next.delete('page')
    setParams(next, { replace: true })
  }

  useEffect(() => {
    document.title = `${t('shop.title')} | SouQna`
  }, [t])

  // Keep the box in sync when the URL changes (e.g. navbar search)
  useEffect(() => {
    setSearchInput(search)
  }, [search])

  // Debounce typing into the search box
  useEffect(() => {
    if (searchInput === search) return
    const id = setTimeout(() => updateParams({ search: searchInput.trim() || null }), 350)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput])

  useEffect(() => {
    apiFetch<{ data: CategoryWithCount[] }>('/api/categories')
      .then(({ data }) => setCategories(data || []))
      .catch(() => setCategories([]))
  }, [])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setFailed(false)
    productService.getAll(page, PAGE_SIZE, { category, search, sort, minPrice, maxPrice })
      .then(res => {
        if (cancelled) return
        setProducts(res.data || [])
        setTotal(res.total || 0)
      })
      .catch(() => { if (!cancelled) setFailed(true) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [page, category, search, sort, minPrice, maxPrice])

  const totalPages = Math.max(Math.ceil(total / PAGE_SIZE), 1)
  const activeCategory = categories.find(c => c.id === category || c.slug === category)
  // Hide categories with nothing to buy, but keep the selected one so its chip stays visible
  const visibleCategories = categories.filter(c => (c.product_count ?? 1) > 0 || c === activeCategory)
  const hasFilters = Boolean(search || category || minPrice || maxPrice || sort !== 'default')

  const goToPage = (p: number) => {
    updateParams({ page: p > 1 ? String(p) : null }, false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const chip = (active: boolean): React.CSSProperties => ({
    padding: '8px 18px', borderRadius: '20px', fontSize: '14px', fontWeight: '500', cursor: 'pointer',
    border: active ? '1.5px solid #2D4A1E' : '1.5px solid #e0dbd0',
    backgroundColor: active ? '#2D4A1E' : '#fff',
    color: active ? '#F7F2E8' : '#1A2E0E',
  })

  return (
    <div style={{ backgroundColor: '#F7F2E8', minHeight: '100vh' }} dir={isRTL ? 'rtl' : 'ltr'}>
      <div style={{ backgroundColor: '#2D4A1E', padding: '36px 24px' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
          <h1 style={{ color: '#F7F2E8', fontFamily: 'Georgia, serif', fontSize: '32px', fontWeight: '700', marginBottom: '6px' }}>
            {activeCategory ? categoryLabel(t, activeCategory) : t('shop.title')}
          </h1>
          <p style={{ color: 'rgba(247,242,232,0.65)', fontSize: '15px' }}>
            {loading ? t('common.loading') : t('shop.showing', { count: total })}
          </p>
        </div>
      </div>

      <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '32px 24px' }}>
        {/* Search, price and sort */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: '220px' }}>
            <span style={{ position: 'absolute', insetInlineStart: '12px', top: '50%', transform: 'translateY(-50%)', fontSize: '14px', color: '#7a8a6e' }}>🔍</span>
            <input
              type="search"
              aria-label={t('common.search')}
              placeholder={t('nav.searchPlaceholder')}
              value={searchInput}
              onChange={e => setSearchInput(e.target.value)}
              style={{ ...fieldStyle, width: '100%', paddingInlineStart: '36px' }}
            />
          </div>
          <input
            type="number" min={0} inputMode="decimal"
            aria-label={t('shop.minPrice')} placeholder={t('shop.minPrice')}
            value={minPrice}
            onChange={e => updateParams({ minPrice: e.target.value || null })}
            style={{ ...fieldStyle, width: '110px' }}
          />
          <input
            type="number" min={0} inputMode="decimal"
            aria-label={t('shop.maxPrice')} placeholder={t('shop.maxPrice')}
            value={maxPrice}
            onChange={e => updateParams({ maxPrice: e.target.value || null })}
            style={{ ...fieldStyle, width: '110px' }}
          />
          <select
            aria-label={t('shop.sortBy')}
            value={sort}
            onChange={e => updateParams({ sort: e.target.value === 'default' ? null : e.target.value })}
            style={{ ...fieldStyle, cursor: 'pointer' }}
          >
            <option value="default">{t('shop.sortNewest')}</option>
            <option value="price-asc">{t('shop.sortPriceAsc')}</option>
            <option value="price-desc">{t('shop.sortPriceDesc')}</option>
            <option value="rating">{t('shop.sortPopular')}</option>
          </select>
        </div>

        {/* Categories */}
        <div style={{ display: 'flex', gap: '8px', marginBottom: '28px', flexWrap: 'wrap' }}>
          <button onClick={() => updateParams({ category: null })} style={chip(!category)}>
            {t('shop.allCategories')}
          </button>
          {visibleCategories.map(cat => {
            const active = cat.id === category || cat.slug === category
            return (
              <button key={cat.id} onClick={() => updateParams({ category: active ? null : cat.slug })} style={chip(active)}>
                {categoryLabel(t, cat)}
              </button>
            )
          })}
        </div>

        {loading ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '20px' }}>
            {Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />)}
          </div>
        ) : failed || products.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '80px 0', color: '#7a8a6e' }}>
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>{failed ? '⚠️' : '🔍'}</div>
            <p style={{ fontSize: '18px', fontWeight: '600', color: '#1A2E0E', marginBottom: '8px' }}>
              {failed ? t('common.loadError') : t('products.noProducts')}
            </p>
            {hasFilters && !failed && (
              <button
                onClick={() => { setSearchInput(''); setParams(new URLSearchParams(), { replace: true }) }}
                style={{ marginTop: '16px', padding: '10px 24px', backgroundColor: '#2D4A1E', color: '#fff', border: 'none', borderRadius: '8px', fontSize: '14px', fontWeight: '600', cursor: 'pointer' }}
              >
                {t('products.clearFilters')}
              </button>
            )}
          </div>
        ) : (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '20px' }}>
              {products.map(product => <ProductCardView key={product.id} product={product} />)}
            </div>

            {totalPages > 1 && (
              <nav aria-label={t('shop.pagination')} style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '12px', marginTop: '36px' }}>
                <button disabled={page <= 1} onClick={() => goToPage(page - 1)} style={{ ...chip(false), opacity: page <= 1 ? 0.4 : 1, cursor: page <= 1 ? 'default' : 'pointer' }}>
                  {isRTL ? '→' : '←'} {t('common.previous')}
                </button>
                <span style={{ fontSize: '14px', color: '#4a5a3e' }}>{t('shop.pageOf', { page, total: totalPages })}</span>
                <button disabled={page >= totalPages} onClick={() => goToPage(page + 1)} style={{ ...chip(false), opacity: page >= totalPages ? 0.4 : 1, cursor: page >= totalPages ? 'default' : 'pointer' }}>
                  {t('common.next')} {isRTL ? '←' : '→'}
                </button>
              </nav>
            )}
          </>
        )}
      </div>
    </div>
  )
}

export default ShopPage
