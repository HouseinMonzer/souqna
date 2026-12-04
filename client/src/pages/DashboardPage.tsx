import { useEffect, useState } from 'react'
import type React from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { apiFetch, ApiError } from '../lib/api'
import { productService } from '../api/products'
import { useAuthStore } from '../store/authStore'
import { Spinner } from '../components/ui'
import { processImage, ImagePresets } from '../lib/imageUtils'
import VendorOrders from '../components/dashboard/VendorOrders'
import VendorAnalytics from '../components/dashboard/VendorAnalytics'
import type { Product, ProductInsert, VendorSubscription } from '../types/database.types'
import { categoryLabel, type CategoryWithCount } from '../lib/categories'

const emptyVendorForm = { storeName: '', description: '', category: '', location: '', phone: '' }
const emptyProductForm = { name: '', description: '', price: '', category: '', stock: '0', imageUrl: '' }
// Store type chosen at vendor setup (a label on the vendor, not a product category)
const storeCategories = ['Organic', 'Food', 'Electronics', 'Beauty', 'Home', 'Fashion', 'Crafts', 'Other']

const labelStyle: React.CSSProperties = { display: 'block', fontSize: '13px', fontWeight: '600', color: '#1A2E0E', marginBottom: '6px' }
const inputStyle: React.CSSProperties = { width: '100%', padding: '11px 14px', borderRadius: '8px', border: '1.5px solid #e0dbd0', fontSize: '14px', color: '#1A2E0E', outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit', backgroundColor: '#fff' }

// ─── Image upload helper ────────────────────────────────────────────────────
function ImageUploadField({ value, onChange, label, preset = 'cover' }: { value: string; onChange: (url: string) => void; label: string; preset?: 'cover' | 'logo' }) {
  const { t } = useTranslation()
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  const handleFile = async (file: File) => {
    if (!file.type.startsWith('image/')) { setError(t('dash.image.notImage')); return }
    if (file.size > 10 * 1024 * 1024) { setError(t('dash.image.tooBig')); return }
    setError('')
    setUploading(true)
    try {
      const dataUrl = await processImage(file, ImagePresets[preset])
      onChange(dataUrl)
    } catch {
      setError(t('dash.image.processFailed'))
    } finally {
      setUploading(false)
    }
  }

  return (
    <div>
      <label style={labelStyle}>{label}</label>
      {value ? (
        <div style={{ position: 'relative', display: 'inline-block' }}>
          <img src={value} alt={t('dash.image.preview')} style={{ width: '120px', height: '80px', objectFit: 'cover', borderRadius: '10px', border: '1.5px solid #e0dbd0', display: 'block' }} />
          <button type="button" onClick={() => onChange('')} aria-label={t('dash.image.remove')} style={{ position: 'absolute', top: '-8px', insetInlineEnd: '-8px', width: '22px', height: '22px', borderRadius: '50%', backgroundColor: '#c62828', color: '#fff', border: 'none', cursor: 'pointer', fontSize: '13px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '700' }}>×</button>
          <label style={{ display: 'block', marginTop: '6px', fontSize: '12px', color: '#5C8A2E', cursor: 'pointer', fontWeight: '600' }}>
            {t('dash.image.change')}
            <input type="file" accept="image/*" style={{ display: 'none' }} onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])} />
          </label>
        </div>
      ) : (
        <div style={{ border: '2px dashed #c8d8a8', borderRadius: '10px', padding: '20px', textAlign: 'center', backgroundColor: '#f8faf5', cursor: 'pointer' }}
          onDragOver={e => e.preventDefault()}
          onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files?.[0]; if (f) handleFile(f) }}
          onMouseEnter={e => (e.currentTarget.style.borderColor = '#5C8A2E')}
          onMouseLeave={e => (e.currentTarget.style.borderColor = '#c8d8a8')}
        >
          {uploading ? <Spinner /> : (
            <>
              <p style={{ fontSize: '13px', color: '#4a5a3e', marginBottom: '10px' }}>🖼️ {t('dash.image.dropOrBrowse')}</p>
              <label style={{ display: 'inline-block', backgroundColor: '#2D4A1E', color: '#fff', borderRadius: '7px', padding: '8px 18px', fontSize: '13px', fontWeight: '600', cursor: 'pointer' }}>
                {t('dash.image.browse')}
                <input type="file" accept="image/*" style={{ display: 'none' }} onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])} />
              </label>
              <p style={{ fontSize: '11px', color: '#7a8a6e', marginTop: '8px' }}>{t('dash.image.formats')}</p>
            </>
          )}
        </div>
      )}
      {error && <p style={{ fontSize: '12px', color: '#c62828', marginTop: '6px', backgroundColor: '#fce4ec', padding: '6px 10px', borderRadius: '6px' }}>{error}</p>}
    </div>
  )
}

// ─── ProductImageUpload (uploads through server → UploadThing) ──────────────
function ProductImageUpload({ value, onChange }: { value: string; onChange: (url: string) => void }) {
  const { t } = useTranslation()
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  const handleFile = async (file: File) => {
    if (!file.type.startsWith('image/')) { setError(t('dash.image.notImage')); return }
    if (file.size > 10 * 1024 * 1024) { setError(t('dash.image.tooBig')); return }
    setError('')
    setUploading(true)
    try {
      const dataUrl = await processImage(file, ImagePresets.product)
      const json = await apiFetch<{ url: string; publicId?: string }>('/api/upload', {
        method: 'POST',
        body: JSON.stringify({ imageData: dataUrl, folder: 'products' }),
      })
      if (!json.url) throw new Error(t('dash.image.uploadFailed'))
      onChange(json.url)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('dash.image.uploadFailed'))
    } finally {
      setUploading(false)
    }
  }

  return (
    <div>
      <label style={labelStyle}>{t('dash.product.image')}</label>
      {value ? (
        <div style={{ position: 'relative', display: 'inline-block' }}>
          <img src={value} alt={t('dash.product.image')} style={{ width: '120px', height: '120px', objectFit: 'cover', borderRadius: '10px', border: '1.5px solid #e0dbd0', display: 'block' }} />
          <button type="button" onClick={() => onChange('')} aria-label={t('dash.image.remove')} style={{ position: 'absolute', top: '-8px', insetInlineEnd: '-8px', width: '22px', height: '22px', borderRadius: '50%', backgroundColor: '#c62828', color: '#fff', border: 'none', cursor: 'pointer', fontSize: '13px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '700' }}>×</button>
          <label style={{ display: 'block', marginTop: '8px', fontSize: '12px', color: '#5C8A2E', cursor: 'pointer', fontWeight: '600' }}>
            {t('dash.image.changeImage')}
            <input type="file" accept="image/*" style={{ display: 'none' }} onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])} />
          </label>
        </div>
      ) : (
        <div
          style={{ border: '2px dashed #c8d8a8', borderRadius: '10px', padding: '28px 16px', textAlign: 'center', backgroundColor: '#f8faf5', cursor: 'pointer', transition: 'all 0.2s' }}
          onDragOver={e => e.preventDefault()}
          onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files?.[0]; if (f) handleFile(f) }}
          onMouseEnter={e => (e.currentTarget.style.borderColor = '#5C8A2E')}
          onMouseLeave={e => (e.currentTarget.style.borderColor = '#c8d8a8')}
        >
          {uploading ? <Spinner /> : (
            <>
              <div style={{ fontSize: '32px', marginBottom: '8px' }}>🖼️</div>
              <p style={{ fontSize: '13px', color: '#4a5a3e', marginBottom: '12px' }}>{t('dash.image.dropHere')}</p>
              <label style={{ display: 'inline-block', backgroundColor: '#2D4A1E', color: '#fff', borderRadius: '7px', padding: '8px 18px', fontSize: '13px', fontWeight: '600', cursor: 'pointer' }}>
                {t('dash.image.browse')}
                <input type="file" accept="image/*" style={{ display: 'none' }} onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])} />
              </label>
              <p style={{ fontSize: '11px', color: '#7a8a6e', marginTop: '8px' }}>{t('dash.image.formats')}</p>
            </>
          )}
        </div>
      )}
      {error && <p style={{ fontSize: '12px', color: '#c62828', marginTop: '6px', backgroundColor: '#fce4ec', padding: '6px 10px', borderRadius: '6px' }}>{error}</p>}
    </div>
  )
}

type VendorDashboard = {
  id: string; name: string; category: string; location: string | null
  description: string | null; sales: number; rating: number; products: Product[]
  slug?: string; phone?: string | null; website?: string | null
  whatsapp?: string | null; instagram?: string | null; facebook?: string | null
  tiktok?: string | null; youtube?: string | null
  logo_url?: string | null; cover_url?: string | null
  status?: 'pending' | 'active' | 'suspended' | 'rejected'
}

const STATUS_BANNERS: Record<string, { bg: string; border: string; color: string; text: string }> = {
  pending: { bg: '#fff8e1', border: '#f59e0b', color: '#92400e', text: '⏳' },
  suspended: { bg: '#fce4ec', border: '#e57373', color: '#c62828', text: '⛔' },
  rejected: { bg: '#fce4ec', border: '#e57373', color: '#c62828', text: '✖' },
}

function BecomeVendorForm({ onSuccess }: { onSuccess: () => void }) {
  const [form, setForm] = useState(emptyVendorForm)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const { loadUser } = useAuthStore()
  const { t, i18n } = useTranslation()
  const isRTL = i18n.language?.startsWith('ar')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.storeName.trim()) return setError(t('dash.setup.nameRequired'))
    setSaving(true)
    setError('')
    try {
      await apiFetch('/api/vendor/setup', { method: 'POST', body: JSON.stringify(form) })
      await loadUser()
      onSuccess()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('common.loadError'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div dir={isRTL ? 'rtl' : 'ltr'} style={{ backgroundColor: '#F7F2E8', minHeight: '100vh' }}>
      <div style={{ backgroundColor: '#2D4A1E', padding: '36px 24px' }}>
        <div style={{ maxWidth: '640px', margin: '0 auto' }}>
          <p style={{ color: '#A3C46C', fontSize: '12px', fontWeight: '700', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: '6px' }}>{t('dash.setup.eyebrow')}</p>
          <h1 style={{ color: '#F7F2E8', fontFamily: 'Georgia, serif', fontSize: '28px', fontWeight: '700' }}>{t('dash.setup.title')}</h1>
          <p style={{ color: 'rgba(247,242,232,0.65)', fontSize: '14px', marginTop: '8px' }}>{t('dash.setup.subtitle')}</p>
        </div>
      </div>
      <div style={{ maxWidth: '640px', margin: '0 auto', padding: '40px 24px' }}>
        <form onSubmit={handleSubmit} style={{ backgroundColor: '#fff', borderRadius: '16px', border: '1.5px solid #e0dbd0', padding: '32px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div>
            <label htmlFor="setup-name" style={labelStyle}>{t('dash.store.name')} *</label>
            <input id="setup-name" placeholder={t('dash.setup.namePlaceholder')} value={form.storeName} onChange={e => setForm({ ...form, storeName: e.target.value })} style={inputStyle} required />
          </div>
          <div>
            <label htmlFor="setup-category" style={labelStyle}>{t('dash.store.category')}</label>
            <select id="setup-category" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} style={inputStyle}>
              <option value="">{t('dash.store.selectCategory')}</option>
              {storeCategories.map(c => <option key={c} value={c}>{t(`dash.categories.${c}`)}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="setup-description" style={labelStyle}>{t('dash.store.description')}</label>
            <textarea id="setup-description" placeholder={t('dash.setup.descriptionPlaceholder')} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} rows={3} style={{ ...inputStyle, resize: 'vertical' }} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label htmlFor="setup-location" style={labelStyle}>{t('dash.store.location')}</label>
              <input id="setup-location" placeholder={t('dash.store.locationPlaceholder')} value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} style={inputStyle} />
            </div>
            <div>
              <label htmlFor="setup-phone" style={labelStyle}>{t('checkout.phone')}</label>
              <input id="setup-phone" dir="ltr" placeholder="+961 ..." value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} style={inputStyle} />
            </div>
          </div>
          {error && <p style={{ color: '#c62828', fontSize: '13px', backgroundColor: '#fce4ec', padding: '10px 14px', borderRadius: '8px' }}>{error}</p>}
          <button type="submit" disabled={saving} style={{ backgroundColor: saving ? '#7a8a6e' : '#2D4A1E', color: '#fff', border: 'none', borderRadius: '10px', padding: '14px', fontSize: '15px', fontWeight: '600', cursor: saving ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
            {saving ? <><Spinner size={18} color="#fff" /> {t('common.loading')}</> : t('dash.setup.create')}
          </button>
        </form>
      </div>
    </div>
  )
}

function DashboardPage() {
  const navigate = useNavigate()
  const { user, loading: authLoading } = useAuthStore()
  const { t, i18n } = useTranslation()
  const isRTL = i18n.language?.startsWith('ar')
  const [vendor, setVendor] = useState<VendorDashboard | null>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [form, setForm] = useState(emptyProductForm)
  const [saving, setSaving] = useState(false)
  const [addError, setAddError] = useState('')
  const [needsSubscription, setNeedsSubscription] = useState(false)
  const [categories, setCategories] = useState<CategoryWithCount[]>([])
  const [aiWriting, setAiWriting] = useState(false)
  const [aiError, setAiError] = useState('')
  const [activeTab, setActiveTab] = useState<'overview' | 'orders' | 'products' | 'add' | 'profile'>('overview')
  const [showBecomeVendor, setShowBecomeVendor] = useState(false)
  const [subscription, setSubscription] = useState<VendorSubscription | null>(null)

  // Profile edit form
  const [profileForm, setProfileForm] = useState({
    storeName: '', description: '', location: '', phone: '', website: '',
    whatsapp: '', instagram: '', facebook: '', tiktok: '', youtube: '',
  })
  const [coverData, setCoverData] = useState('')
  const [logoData, setLogoData] = useState('')
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [profileSuccess, setProfileSuccess] = useState(false)

  const loadData = async () => {
    setLoading(true)
    try {
      const response = await apiFetch<{ success: boolean; data: VendorDashboard }>('/api/vendor/me')
      const vd = response.data
      setVendor(vd)
      setProducts(vd.products || [])
      setProfileForm({
        storeName: vd.name || '',
        description: vd.description || '',
        location: vd.location || '',
        phone: vd.phone || '',
        website: vd.website || '',
        whatsapp: vd.whatsapp || '',
        instagram: vd.instagram || '',
        facebook: vd.facebook || '',
        tiktok: vd.tiktok || '',
        youtube: vd.youtube || '',
      })
      // Load subscription
      try {
        const subRes = await apiFetch<{ data: VendorSubscription | null }>('/api/subscriptions/my')
        setSubscription(subRes.data)
      } catch { /* no subscription yet */ }
    } catch {
      setShowBecomeVendor(true)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    document.title = `${t('dash.title')} | SouQna`
  }, [t])

  // Products can only use the categories the admin manages (same list as the shop filter)
  useEffect(() => {
    apiFetch<{ data: CategoryWithCount[] }>('/api/categories')
      .then(res => setCategories(res.data))
      .catch(() => setCategories([]))
  }, [])

  useEffect(() => {
    if (!authLoading && !user) { navigate('/sign-in'); return }
    if (user) loadData()
  }, [authLoading, user, navigate])

  const handleVendorCreated = () => { setShowBecomeVendor(false); loadData() }

  const handleSubmit = async () => {
    if (!form.name || !form.price) { setAddError(t('dash.product.required')); return }
    setSaving(true)
    setAddError('')
    setNeedsSubscription(false)
    const payload: ProductInsert = {
      name: form.name,
      description: form.description || null,
      price: Number(form.price),
      categoryId: form.category || null,
      stock: Number(form.stock || 0),
      imageUrl: form.imageUrl || null,
    }
    try {
      if (editingProduct) {
        await productService.update(editingProduct.id, payload)
      } else {
        await productService.create(payload)
      }
      setForm(emptyProductForm)
      setEditingProduct(null)
      setActiveTab('products')
      loadData()
    } catch (err: unknown) {
      setNeedsSubscription(err instanceof ApiError && err.data?.needsSubscription === true)
      setAddError(err instanceof Error ? err.message : t('dash.product.saveFailed'))
    } finally {
      setSaving(false)
    }
  }

  const handleAiDescription = async () => {
    if (form.name.trim().length < 2) { setAiError(t('dash.product.aiNeedName')); return }
    setAiWriting(true)
    setAiError('')
    try {
      const description = await productService.generateDescription({
        name: form.name.trim(),
        category: categories.find(c => c.id === form.category)?.name || null,
        notes: form.description.trim().slice(0, 1000) || null,
        lang: isRTL ? 'ar' : 'en',
      })
      setForm(f => ({ ...f, description }))
    } catch (err: unknown) {
      const status = err instanceof ApiError ? err.status : 0
      setAiError(
        status === 429 ? t('dash.product.aiLimit')
          : status === 403 ? t('dash.product.aiNeedsSub')
          : status === 503 ? t('dash.product.aiUnavailable')
          : t('dash.product.aiFailed'),
      )
    } finally {
      setAiWriting(false)
    }
  }

  const handleEdit = (product: Product) => {
    setEditingProduct(product)
    setForm({
      name: product.name,
      description: product.description || '',
      price: String(product.price),
      category: product.categories?.id || product.category?.id || '',
      stock: String(product.stock || 0),
      imageUrl: product.primary_image || '',
    })
    setActiveTab('add')
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm(t('dash.product.deleteConfirm'))) return
    await productService.delete(id)
    loadData()
  }

  const handleSaveProfile = async () => {
    setProfileSaving(true)
    setProfileError('')
    setProfileSuccess(false)
    try {
      await apiFetch('/api/vendor/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          storeName: profileForm.storeName,
          description: profileForm.description || null,
          location: profileForm.location || null,
          phone: profileForm.phone || null,
          website: profileForm.website || null,
          whatsapp: profileForm.whatsapp || null,
          instagram: profileForm.instagram || null,
          facebook: profileForm.facebook || null,
          tiktok: profileForm.tiktok || null,
          youtube: profileForm.youtube || null,
        }),
      })
      if (coverData) {
        await apiFetch('/api/vendor/cover', { method: 'POST', body: JSON.stringify({ imageData: coverData }) })
        setCoverData('')
      }
      if (logoData) {
        await apiFetch('/api/vendor/logo', { method: 'POST', body: JSON.stringify({ imageData: logoData }) })
        setLogoData('')
      }
      setProfileSuccess(true)
      setTimeout(() => setProfileSuccess(false), 3000)
      loadData()
    } catch (err: unknown) {
      setProfileError(err instanceof Error ? err.message : t('dash.store.saveFailed'))
    } finally {
      setProfileSaving(false)
    }
  }

  if (loading || authLoading) {
    return (
      <div style={{ backgroundColor: '#F7F2E8', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px' }}>
        <Spinner size={32} />
        <p style={{ color: '#7a8a6e', fontSize: '16px' }}>{t('common.loading')}</p>
      </div>
    )
  }

  if (showBecomeVendor) return <BecomeVendorForm onSuccess={handleVendorCreated} />

  const subStatus = subscription?.status
  const subActive = subStatus === 'active'

  return (
    <div dir={isRTL ? 'rtl' : 'ltr'} style={{ backgroundColor: '#F7F2E8', minHeight: '100vh' }}>
      <div style={{ backgroundColor: '#2D4A1E', padding: '28px 24px' }}>
        <div style={{ maxWidth: '1100px', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <p style={{ color: '#A3C46C', fontSize: '12px', fontWeight: '700', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: '4px' }}>{t('dash.title')}</p>
            <h1 style={{ color: '#F7F2E8', fontFamily: 'Georgia, serif', fontSize: '26px', fontWeight: '700' }}>
              {vendor?.name || user?.profile?.full_name || user?.email}
            </h1>
            <p style={{ color: 'rgba(247,242,232,0.6)', fontSize: '13px', marginTop: '2px' }}>
              {vendor?.location || t('dash.store.lebanon')} · {vendor?.category ? t(`dash.categories.${vendor.category}`, { defaultValue: vendor.category }) : t('dash.store.general')}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
            {vendor?.slug && (
              <Link to={`/vendors/${vendor.slug}`} style={{ fontSize: '13px', color: '#A3C46C', textDecoration: 'none', padding: '8px 16px', backgroundColor: 'rgba(163,196,108,0.15)', borderRadius: '8px', fontWeight: '600' }}>
                {t('dash.viewShop')} {isRTL ? '←' : '→'}
              </Link>
            )}
            {!subActive && (
              <Link to="/subscribe" style={{ fontSize: '13px', color: '#fff', textDecoration: 'none', padding: '8px 16px', backgroundColor: '#f59e0b', borderRadius: '8px', fontWeight: '700' }}>
                {subStatus === 'pending_payment' ? `⏳ ${t('dash.sub.pendingShort')}` : `⭐ ${t('dash.sub.subscribeToSell')}`}
              </Link>
            )}
            <button onClick={() => { setEditingProduct(null); setForm(emptyProductForm); setActiveTab('add') }} style={{ backgroundColor: '#5C8A2E', color: '#fff', border: 'none', borderRadius: '8px', padding: '11px 22px', fontSize: '14px', fontWeight: '600', cursor: 'pointer' }}>
              + {t('dash.product.add')}
            </button>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: '1100px', margin: '0 auto', padding: '28px 24px' }}>
        {vendor?.status && STATUS_BANNERS[vendor.status] && (
          <div role="status" style={{ backgroundColor: STATUS_BANNERS[vendor.status].bg, border: `1.5px solid ${STATUS_BANNERS[vendor.status].border}`, color: STATUS_BANNERS[vendor.status].color, borderRadius: '10px', padding: '14px 16px', marginBottom: '20px', fontSize: '14px', fontWeight: 600 }}>
            {STATUS_BANNERS[vendor.status].text} {t(`dash.banner.${vendor.status}`)}
          </div>
        )}
        {/* Stats */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px', marginBottom: '24px' }}>
          {[
            { label: t('stats.products'), val: products.length, icon: '📦' },
            { label: t('dash.stats.sales'), val: vendor?.sales || 0, icon: '🛍️' },
            { label: t('dash.stats.rating'), val: vendor?.rating ? `${vendor.rating.toFixed(1)} ★` : '—', icon: '⭐' },
            { label: t('dash.stats.subscription'), val: t(`dash.sub.state.${subActive ? 'active' : subStatus === 'pending_payment' ? 'pending' : 'none'}`), icon: subActive ? '✅' : '⚠️' },
          ].map(stat => (
            <div key={stat.label} style={{ backgroundColor: '#fff', borderRadius: '12px', border: '1.5px solid #e0dbd0', padding: '16px 18px', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
              <div style={{ fontSize: '20px', marginBottom: '6px' }}>{stat.icon}</div>
              <div style={{ fontSize: '20px', fontWeight: '700', color: '#1A2E0E', fontFamily: 'Georgia, serif' }}>{stat.val}</div>
              <div style={{ fontSize: '12px', color: '#7a8a6e', marginTop: '2px' }}>{stat.label}</div>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: '4px', marginBottom: '24px', flexWrap: 'wrap' }}>
          {[
            { key: 'overview', label: `🏠 ${t('dash.tabs.overview')}` },
            { key: 'orders', label: `🧾 ${t('vendorAnalytics.orders')}` },
            { key: 'products', label: `📦 ${t('stats.products')} (${products.length})` },
            { key: 'add', label: editingProduct ? `✏️ ${t('dash.product.edit')}` : `➕ ${t('dash.product.add')}` },
            { key: 'profile', label: `⚙️ ${t('dash.tabs.settings')}` },
          ].map(tab => (
            <button key={tab.key}
              onClick={() => { setActiveTab(tab.key as typeof activeTab); setAddError(''); if (tab.key !== 'add') { setEditingProduct(null); setForm(emptyProductForm) } }}
              style={{
                padding: '9px 18px', borderRadius: '8px', fontSize: '14px', fontWeight: '500', cursor: 'pointer',
                border: activeTab === tab.key ? 'none' : '1.5px solid #e0dbd0',
                backgroundColor: activeTab === tab.key ? '#2D4A1E' : '#fff',
                color: activeTab === tab.key ? '#F7F2E8' : '#1A2E0E',
                transition: 'all 0.15s',
              }}>
              {tab.label}
            </button>
          ))}
        </div>

        {/* Overview */}
        {activeTab === 'overview' && vendor?.status === 'active' && <VendorAnalytics onOpenOrders={() => setActiveTab('orders')} />}
        {activeTab === 'overview' && (
          <div style={{ backgroundColor: '#fff', borderRadius: '14px', border: '1.5px solid #e0dbd0', padding: '24px' }}>
            <h2 style={{ fontFamily: 'Georgia, serif', fontSize: '18px', color: '#1A2E0E', marginBottom: '16px' }}>{t('dash.tabs.overview')}</h2>
            {vendor?.cover_url && (
              <div style={{ borderRadius: '12px', overflow: 'hidden', marginBottom: '16px', height: '160px' }}>
                <img src={vendor.cover_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              </div>
            )}
            <div style={{ display: 'flex', gap: '16px', alignItems: 'center', marginBottom: '16px' }}>
              <div style={{ width: '60px', height: '60px', borderRadius: '50%', overflow: 'hidden', backgroundColor: '#EBF2DE', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px', fontWeight: '700', color: '#2D4A1E', flexShrink: 0, border: '2px solid #e0dbd0' }}>
                {vendor?.logo_url ? <img src={vendor.logo_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : vendor?.name?.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <h3 style={{ fontFamily: 'Georgia, serif', fontSize: '18px', color: '#1A2E0E', margin: 0 }}>{vendor?.name}</h3>
                <p style={{ fontSize: '13px', color: '#7a8a6e', margin: '2px 0 0' }}>{vendor?.location} · {vendor?.category}</p>
              </div>
            </div>
            <p style={{ color: '#4a5a3e', lineHeight: 1.7, marginBottom: '16px' }}>{vendor?.description || t('dash.store.noDescription')}</p>
            {!subActive && (
              <div style={{ backgroundColor: '#fff8e1', borderRadius: '10px', padding: '14px 16px', border: '1.5px solid #f59e0b', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <p style={{ fontSize: '14px', color: '#92400e', fontWeight: '600', margin: 0 }}>
                  {subStatus === 'pending_payment' ? `⏳ ${t('dash.sub.pendingLong')}` : `⚠️ ${t('dash.sub.callToAction')}`}
                </p>
                {subStatus !== 'pending_payment' && (
                  <Link to="/subscribe" style={{ fontSize: '13px', color: '#fff', backgroundColor: '#f59e0b', padding: '8px 16px', borderRadius: '8px', textDecoration: 'none', fontWeight: '700', flexShrink: 0 }}>
                    {t('dash.sub.subscribeNow')}
                  </Link>
                )}
              </div>
            )}
          </div>
        )}

        {/* Orders */}
        {activeTab === 'orders' && <VendorOrders />}

        {/* Products */}
        {activeTab === 'products' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {products.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '60px 0', backgroundColor: '#fff', borderRadius: '14px', border: '1.5px solid #e0dbd0' }}>
                <p style={{ fontSize: '40px', marginBottom: '12px' }}>📦</p>
                <p style={{ fontSize: '16px', color: '#1A2E0E', fontWeight: '600', marginBottom: '8px' }}>{t('vendorAnalytics.noProducts')}</p>
                <p style={{ fontSize: '14px', color: '#7a8a6e', marginBottom: '20px' }}>{t('dash.product.firstHint')}</p>
                <button onClick={() => setActiveTab('add')} style={{ backgroundColor: '#2D4A1E', color: '#fff', border: 'none', borderRadius: '8px', padding: '10px 24px', fontSize: '14px', fontWeight: '600', cursor: 'pointer' }}>
                  {t('dash.product.addFirst')}
                </button>
              </div>
            ) : products.map(product => (
              <div key={product.id} style={{ backgroundColor: '#fff', borderRadius: '12px', border: '1.5px solid #e0dbd0', padding: '16px', display: 'flex', alignItems: 'center', gap: '14px', boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}>
                <div style={{ width: '56px', height: '56px', borderRadius: '10px', backgroundColor: '#EBF2DE', overflow: 'hidden', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '24px' }}>
                  {product.primary_image ? <img src={product.primary_image} alt={product.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : '🛍️'}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <h3 style={{ fontSize: '15px', fontWeight: '600', color: '#1A2E0E', marginBottom: '3px', fontFamily: 'Georgia, serif', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{product.name}</h3>
                  <p style={{ fontSize: '12px', color: '#7a8a6e' }}>{(product.categories || product.category) ? categoryLabel(t, (product.categories || product.category)!) : t('dash.product.uncategorized')} · ${Number(product.price).toFixed(2)} · {t('dash.product.stock')}: {product.stock}</p>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexShrink: 0, alignItems: 'center' }}>
                  <span style={{ padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: '600', backgroundColor: product.status === 'active' ? '#EBF2DE' : '#f5f5f5', color: product.status === 'active' ? '#2D4A1E' : '#7a8a6e' }}>{t(`dash.productStatus.${product.status}`, { defaultValue: product.status })}</span>
                  <button onClick={() => handleEdit(product)} style={{ backgroundColor: '#EBF2DE', color: '#2D4A1E', border: 'none', borderRadius: '7px', padding: '7px 14px', fontSize: '13px', fontWeight: '600', cursor: 'pointer' }}>{t('reviews.edit')}</button>
                  <button onClick={() => handleDelete(product.id)} style={{ backgroundColor: '#fce4ec', color: '#c62828', border: 'none', borderRadius: '7px', padding: '7px 14px', fontSize: '13px', fontWeight: '600', cursor: 'pointer' }}>{t('reviews.delete')}</button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Add/Edit Product */}
        {activeTab === 'add' && (
          <div style={{ backgroundColor: '#fff', borderRadius: '14px', border: '1.5px solid #e0dbd0', padding: '28px', maxWidth: '600px' }}>
            <h2 style={{ fontFamily: 'Georgia, serif', fontSize: '20px', color: '#1A2E0E', marginBottom: '24px' }}>
              {editingProduct ? t('dash.product.edit') : t('dash.product.addNew')}
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <input aria-label={t('dash.product.name')} placeholder={`${t('dash.product.name')} *`} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} style={inputStyle} />
              <div>
                <textarea aria-label={t('dash.store.description')} placeholder={t('dash.store.description')} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} rows={4} style={{ ...inputStyle, resize: 'vertical' }} />
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '8px', flexWrap: 'wrap' }}>
                  <button type="button" onClick={handleAiDescription} disabled={aiWriting} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', backgroundColor: '#EBF2DE', color: '#2D4A1E', border: '1.5px solid #c8d9b0', borderRadius: '8px', padding: '8px 14px', fontSize: '13px', fontWeight: '600', cursor: aiWriting ? 'wait' : 'pointer', opacity: aiWriting ? 0.75 : 1 }}>
                    {aiWriting ? <><Spinner size={14} color="#2D4A1E" /> {t('dash.product.aiWriting')}</> : <>✨ {t('dash.product.aiWrite')}</>}
                  </button>
                  <span style={{ fontSize: '12px', color: '#7a8a6e' }}>{t('dash.product.aiHint')}</span>
                </div>
                {aiError && <p role="alert" style={{ color: '#c62828', fontSize: '12px', margin: '6px 0 0' }}>{aiError}</p>}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <input type="number" min="0" step="0.01" aria-label={t('dash.product.price')} placeholder={`${t('dash.product.price')} *`} value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} style={inputStyle} />
                <input type="number" min="0" step="1" aria-label={t('dash.product.stock')} placeholder={t('dash.product.stock')} value={form.stock} onChange={e => setForm({ ...form, stock: e.target.value })} style={inputStyle} />
              </div>
              <ProductImageUpload value={form.imageUrl} onChange={url => setForm({ ...form, imageUrl: url })} />
              <select aria-label={t('dash.store.category')} value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} style={inputStyle}>
                <option value="">{t('dash.store.selectCategory')}</option>
                {categories.map(c => <option key={c.id} value={c.id}>{categoryLabel(t, c)}</option>)}
              </select>
              {addError && (
                <p role="alert" style={{ color: '#c62828', fontSize: '13px', backgroundColor: '#fce4ec', padding: '10px 14px', borderRadius: '8px', margin: 0 }}>
                  {addError}
                  {needsSubscription && <> <Link to="/subscribe" style={{ color: '#2D4A1E', fontWeight: 700 }}>{t('dash.sub.subscribeNow')} {isRTL ? '←' : '→'}</Link></>}
                </p>
              )}
              <div style={{ display: 'flex', gap: '10px' }}>
                <button onClick={handleSubmit} disabled={saving} style={{ flex: 1, backgroundColor: saving ? '#7a8a6e' : '#2D4A1E', color: '#fff', border: 'none', borderRadius: '8px', padding: '13px', fontSize: '15px', fontWeight: '600', cursor: saving ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                  {saving ? <><Spinner size={18} color="#fff" /> {t('common.loading')}</> : editingProduct ? t('dash.product.update') : t('dash.product.add')}
                </button>
                <button onClick={() => { setActiveTab('products'); setEditingProduct(null); setForm(emptyProductForm) }} style={{ backgroundColor: '#fff', color: '#7a8a6e', border: '1.5px solid #e0dbd0', borderRadius: '8px', padding: '13px 20px', fontSize: '14px', cursor: 'pointer' }}>
                  {t('common.cancel')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Profile / Store Settings */}
        {activeTab === 'profile' && (
          <div style={{ backgroundColor: '#fff', borderRadius: '14px', border: '1.5px solid #e0dbd0', padding: '28px', maxWidth: '700px' }}>
            <h2 style={{ fontFamily: 'Georgia, serif', fontSize: '20px', color: '#1A2E0E', marginBottom: '24px' }}>
              {t('dash.tabs.settings')}
            </h2>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              {/* Cover & Logo */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <ImageUploadField
                  label={t('dash.store.cover')}
                  value={coverData || vendor?.cover_url || ''}
                  onChange={setCoverData}
                  preset="cover"
                />
                <ImageUploadField
                  label={t('dash.store.logo')}
                  value={logoData || vendor?.logo_url || ''}
                  onChange={setLogoData}
                  preset="logo"
                />
              </div>

              <div>
                <label style={labelStyle}>{t('dash.store.name')}</label>
                <input value={profileForm.storeName} onChange={e => setProfileForm({ ...profileForm, storeName: e.target.value })} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>{t('dash.store.description')}</label>
                <textarea value={profileForm.description} onChange={e => setProfileForm({ ...profileForm, description: e.target.value })} rows={3} style={{ ...inputStyle, resize: 'vertical' }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={labelStyle}>{t('dash.store.location')}</label>
                  <input value={profileForm.location} onChange={e => setProfileForm({ ...profileForm, location: e.target.value })} placeholder={t('dash.store.locationPlaceholder')} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>{t('checkout.phone')}</label>
                  <input dir="ltr" value={profileForm.phone} onChange={e => setProfileForm({ ...profileForm, phone: e.target.value })} placeholder="+961..." style={inputStyle} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={labelStyle}>WhatsApp</label>
                  <input dir="ltr" value={profileForm.whatsapp} onChange={e => setProfileForm({ ...profileForm, whatsapp: e.target.value })} placeholder="+961..." style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>{t('dash.store.website')}</label>
                  <input dir="ltr" value={profileForm.website} onChange={e => setProfileForm({ ...profileForm, website: e.target.value })} placeholder="https://..." style={inputStyle} />
                </div>
              </div>

              <div>
                <p style={{ fontSize: '13px', fontWeight: '700', color: '#1A2E0E', marginBottom: '10px' }}>{t('dash.store.social')}</p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  {[
                    { key: 'instagram', label: '📸 Instagram', placeholder: t('dash.store.socialHandle') },
                    { key: 'facebook', label: '👥 Facebook', placeholder: t('dash.store.socialHandle') },
                    { key: 'tiktok', label: '🎵 TikTok', placeholder: '@username' },
                    { key: 'youtube', label: '▶️ YouTube', placeholder: t('dash.store.channelUrl') },
                  ].map(({ key, label, placeholder }) => (
                    <div key={key}>
                      <label style={labelStyle}>{label}</label>
                      <input
                        value={profileForm[key as keyof typeof profileForm]}
                        onChange={e => setProfileForm({ ...profileForm, [key]: e.target.value })}
                        placeholder={placeholder}
                        dir="ltr"
                        style={inputStyle}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {profileError && <p style={{ color: '#c62828', fontSize: '13px', backgroundColor: '#fce4ec', padding: '10px 14px', borderRadius: '8px' }}>{profileError}</p>}
              {profileSuccess && <p style={{ color: '#2D4A1E', fontSize: '13px', backgroundColor: '#EBF2DE', padding: '10px 14px', borderRadius: '8px' }}>✓ {t('dash.store.saved')}</p>}

              <button onClick={handleSaveProfile} disabled={profileSaving} style={{
                backgroundColor: profileSaving ? '#7a8a6e' : '#2D4A1E', color: '#fff', border: 'none',
                borderRadius: '10px', padding: '14px', fontSize: '15px', fontWeight: '600',
                cursor: profileSaving ? 'not-allowed' : 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
              }}>
                {profileSaving ? <><Spinner size={18} color="#fff" /> {t('common.loading')}</> : t('account.save')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default DashboardPage
