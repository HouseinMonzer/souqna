import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { reviewService, type ReviewPage } from '../api/reviews'
import { useAuthStore } from '../store/authStore'
import { Spinner } from './ui'

const card: React.CSSProperties = { backgroundColor: '#fff', borderRadius: 12, padding: 28, border: '1.5px solid #e0dbd0', marginBottom: 48 }

function StarRow({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span aria-hidden="true" style={{ letterSpacing: 1 }}>
      {[1, 2, 3, 4, 5].map(i => <span key={i} style={{ color: i <= Math.round(value) ? '#A3C46C' : '#d4cfc0', fontSize: size }}>★</span>)}
    </span>
  )
}

function StarPicker({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  const [hover, setHover] = useState(0)
  return (
    <div role="radiogroup" aria-label={label} style={{ display: 'flex', gap: 4 }} onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map(i => (
        <button key={i} type="button" role="radio" aria-checked={value === i} aria-label={`${i}/5`}
          onClick={() => onChange(i)} onMouseEnter={() => setHover(i)}
          style={{ background: 'none', border: 'none', padding: 2, cursor: 'pointer', fontSize: 28, lineHeight: 1, color: i <= (hover || value) ? '#A3C46C' : '#d4cfc0' }}>
          ★
        </button>
      ))}
    </div>
  )
}

export default function ProductReviews({ productId, onRatingChange }: { productId: string; onRatingChange?: (average: number, count: number) => void }) {
  const { t, i18n } = useTranslation()
  const isRTL = i18n.language?.startsWith('ar')
  const location = useLocation()
  const user = useAuthStore(s => s.user)
  const [data, setData] = useState<ReviewPage | null>(null)
  const [page, setPage] = useState(1)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await reviewService.list(productId, page)
      setData(res)
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.loadError'))
    }
  }, [productId, page, t])

  // Reload when the signed-in user changes, so canReview / mine are right
  useEffect(() => { load() }, [load, user?.id])

  const startEditing = () => {
    setRating(data?.mine?.rating || 0)
    setComment(data?.mine?.comment || '')
    setEditing(true)
  }

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!rating) { setError(t('reviews.pickRating')); return }
    setSaving(true)
    setError('')
    try {
      await reviewService.save(productId, rating, comment)
      setEditing(false)
      setPage(1)
      const res = await reviewService.list(productId, 1)
      setData(res)
      onRatingChange?.(res.summary.average, res.summary.count)
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.loadError'))
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!window.confirm(t('reviews.deleteConfirm'))) return
    setSaving(true)
    try {
      await reviewService.removeMine(productId)
      const res = await reviewService.list(productId, 1)
      setPage(1)
      setData(res)
      onRatingChange?.(res.summary.average, res.summary.count)
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.loadError'))
    } finally {
      setSaving(false)
    }
  }

  const dateFmt = new Intl.DateTimeFormat(isRTL ? 'ar-LB' : 'en-GB', { dateStyle: 'medium' })

  if (!data) {
    return (
      <section style={card} aria-labelledby="reviews-title">
        <h2 id="reviews-title" style={{ fontFamily: 'Georgia, serif', fontSize: 20, color: '#1A2E0E', margin: '0 0 16px' }}>{t('reviews.title')}</h2>
        {error ? <p role="alert" style={{ color: '#c62828', margin: 0 }}>{error}</p> : <Spinner size={22} />}
      </section>
    )
  }

  const { summary } = data
  return (
    <section style={card} aria-labelledby="reviews-title">
      <h2 id="reviews-title" style={{ fontFamily: 'Georgia, serif', fontSize: 20, color: '#1A2E0E', margin: '0 0 18px' }}>{t('reviews.title')}</h2>

      <div style={{ display: 'flex', gap: 28, flexWrap: 'wrap', marginBottom: 22 }}>
        <div style={{ minWidth: 120 }}>
          <div style={{ fontFamily: 'Georgia, serif', fontSize: 40, fontWeight: 700, color: '#1A2E0E', lineHeight: 1 }}>{summary.count ? summary.average.toFixed(1) : '—'}</div>
          <StarRow value={summary.average} />
          <div style={{ fontSize: 13, color: '#7a8a6e', marginTop: 4 }}>{t('reviews.count', { count: summary.count })}</div>
        </div>
        {summary.count > 0 && (
          <div style={{ flex: 1, minWidth: 200, display: 'flex', flexDirection: 'column', gap: 4 }}>
            {([5, 4, 3, 2, 1] as const).map(star => {
              const n = summary.distribution[star] || 0
              return (
                <div key={star} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: '#7a8a6e' }}>
                  <span style={{ width: 22 }}>{star}★</span>
                  <div style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: '#f0ece4', overflow: 'hidden' }}>
                    <div style={{ width: `${(n / summary.count) * 100}%`, height: '100%', backgroundColor: '#A3C46C' }} />
                  </div>
                  <span style={{ width: 24, textAlign: 'end' }}>{n}</span>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {error && <p role="alert" style={{ color: '#c62828', backgroundColor: '#fce4ec', padding: '10px 14px', borderRadius: 8 }}>{error}</p>}

      {/* Write / edit */}
      {editing ? (
        <form onSubmit={save} style={{ backgroundColor: '#f8faf5', borderRadius: 12, padding: 18, marginBottom: 22 }}>
          <p style={{ fontWeight: 700, color: '#1A2E0E', margin: '0 0 8px' }}>{t('reviews.yourRating')}</p>
          <StarPicker value={rating} onChange={setRating} label={t('reviews.yourRating')} />
          <label htmlFor="review-comment" style={{ display: 'block', fontWeight: 600, fontSize: 13, color: '#1A2E0E', margin: '14px 0 6px' }}>{t('reviews.comment')}</label>
          <textarea id="review-comment" value={comment} onChange={e => setComment(e.target.value)} maxLength={1000} rows={3}
            placeholder={t('reviews.commentPlaceholder')}
            style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1.5px solid #e0dbd0', fontSize: 14, fontFamily: 'inherit', boxSizing: 'border-box', resize: 'vertical' }} />
          <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
            <button type="submit" disabled={saving} style={{ backgroundColor: '#2D4A1E', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 20px', fontWeight: 700, cursor: saving ? 'wait' : 'pointer' }}>
              {saving ? t('common.loading') : t('reviews.submit')}
            </button>
            <button type="button" onClick={() => setEditing(false)} style={{ background: 'none', border: '1.5px solid #e0dbd0', borderRadius: 8, padding: '10px 18px', color: '#4a5a3e', cursor: 'pointer' }}>
              {t('common.cancel')}
            </button>
          </div>
        </form>
      ) : data.mine ? (
        <div style={{ backgroundColor: '#f8faf5', borderRadius: 12, padding: 16, marginBottom: 22, display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: 14, color: '#2D4A1E', fontWeight: 600 }}>{t('reviews.youReviewed')} <StarRow value={data.mine.rating} size={14} /></span>
          <span style={{ display: 'flex', gap: 8 }}>
            <button type="button" onClick={startEditing} style={{ background: 'none', border: '1.5px solid #5C8A2E', color: '#5C8A2E', borderRadius: 8, padding: '6px 14px', fontWeight: 600, cursor: 'pointer' }}>{t('reviews.edit')}</button>
            <button type="button" onClick={remove} disabled={saving} style={{ background: 'none', border: '1.5px solid #e57373', color: '#c62828', borderRadius: 8, padding: '6px 14px', fontWeight: 600, cursor: 'pointer' }}>{t('reviews.delete')}</button>
          </span>
        </div>
      ) : data.canReview ? (
        <button type="button" onClick={startEditing} style={{ backgroundColor: '#2D4A1E', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 20px', fontWeight: 700, cursor: 'pointer', marginBottom: 22 }}>
          ✍️ {t('reviews.write')}
        </button>
      ) : (
        <p style={{ fontSize: 13, color: '#7a8a6e', marginBottom: 22 }}>
          {user
            ? t('reviews.onlyBuyers')
            : <>{t('reviews.signInToReview')} <Link to="/login" state={{ from: location.pathname }} style={{ color: '#5C8A2E', fontWeight: 700 }}>{t('auth.signIn')}</Link></>}
        </p>
      )}

      {data.data.length === 0 ? (
        <p style={{ color: '#7a8a6e', margin: 0 }}>{t('reviews.none')}</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {data.data.map(r => (
            <li key={r.id} style={{ borderTop: '1px solid #f0ece4', padding: '14px 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                <span style={{ fontWeight: 700, color: '#1A2E0E', fontSize: 14 }}>{r.author} <StarRow value={r.rating} size={13} /></span>
                <span style={{ fontSize: 12, color: '#9aa38e' }}>{dateFmt.format(new Date(r.created_at))}</span>
              </div>
              {r.comment && <p style={{ margin: '6px 0 0', color: '#4a5a3e', fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{r.comment}</p>}
            </li>
          ))}
        </ul>
      )}

      {data.totalPages > 1 && (
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 14 }}>
          <button type="button" disabled={page <= 1} onClick={() => setPage(p => p - 1)} style={{ background: 'none', border: '1.5px solid #e0dbd0', borderRadius: 8, padding: '6px 14px', cursor: page <= 1 ? 'default' : 'pointer' }}>{t('common.previous')}</button>
          <span style={{ alignSelf: 'center', fontSize: 13, color: '#7a8a6e' }}>{t('shop.pageOf', { page, total: data.totalPages })}</span>
          <button type="button" disabled={page >= data.totalPages} onClick={() => setPage(p => p + 1)} style={{ background: 'none', border: '1.5px solid #e0dbd0', borderRadius: 8, padding: '6px 14px', cursor: page >= data.totalPages ? 'default' : 'pointer' }}>{t('common.next')}</button>
        </div>
      )}
    </section>
  )
}
