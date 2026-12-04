import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { apiFetch } from '../lib/api'
import { compressImage } from '../lib/imageUtils'
import { Spinner } from '../components/ui'
import type { SubscriptionPlan, PaymentMethod } from '../types/database.types'
import { SUBSCRIPTION_PRICES } from '../types/database.types'

type ManualMethod = Exclude<PaymentMethod, 'credit_card'>

interface PublicSettings {
  wishMoneyNumber: string | null
  omtNumber: string | null
  subscriptionPrices?: Record<SubscriptionPlan, number>
}

const METHOD_ICONS: Record<ManualMethod, string> = { wish_money: '💸', omt: '🏦', cash_delivery: '💵' }
const METHODS: ManualMethod[] = ['wish_money', 'omt', 'cash_delivery']
const FEATURES = ['listings', 'storefront', 'orders', 'analytics', 'support'] as const

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '11px 14px', borderRadius: '8px',
  border: '1.5px solid #e0dbd0', fontSize: '14px', color: '#1A2E0E',
  outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit',
  backgroundColor: '#fff',
}

function SubscriptionPage() {
  const navigate = useNavigate()
  const { t, i18n } = useTranslation()
  const isRTL = i18n.language?.startsWith('ar')
  const [step, setStep] = useState<'plan' | 'payment' | 'success'>('plan')
  const [plan, setPlan] = useState<SubscriptionPlan>('monthly')
  const [paymentMethod, setPaymentMethod] = useState<ManualMethod>('wish_money')
  const [settings, setSettings] = useState<PublicSettings | null>(null)
  const [proofFile, setProofFile] = useState('')
  const [proofLoading, setProofLoading] = useState(false)
  const [address, setAddress] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    document.title = `${t('subscription.title')} | SouQna`
  }, [t])

  useEffect(() => {
    apiFetch<{ data: PublicSettings }>('/api/settings/public')
      .then(res => setSettings(res.data))
      .catch(() => setSettings({ wishMoneyNumber: null, omtNumber: null }))
  }, [])

  const prices = settings?.subscriptionPrices || SUBSCRIPTION_PRICES
  const savings = Math.round(100 - (prices.annual / (prices.monthly * 12)) * 100)
  const transferNumber = paymentMethod === 'wish_money' ? settings?.wishMoneyNumber : paymentMethod === 'omt' ? settings?.omtNumber : null
  const needsProof = paymentMethod === 'wish_money' || paymentMethod === 'omt'
  const canSubmit = needsProof ? !!proofFile && !!transferNumber : address.trim().length >= 5

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError(t('subscription.errors.imageOnly'))
      return
    }
    setError('')
    setProofLoading(true)
    try {
      setProofFile(await compressImage(file, { maxWidth: 1600, maxHeight: 1600, quality: 0.85 }))
    } catch {
      setError(t('subscription.errors.imageRead'))
    } finally {
      setProofLoading(false)
    }
  }

  const handleSubmit = async () => {
    if (!canSubmit) {
      setError(needsProof ? t('subscription.errors.proofRequired') : t('subscription.errors.addressRequired'))
      return
    }
    setSubmitting(true)
    setError('')
    try {
      await apiFetch('/api/subscriptions', {
        method: 'POST',
        body: JSON.stringify({
          plan,
          paymentMethod,
          paymentProof: needsProof ? proofFile : null,
          shippingAddress: paymentMethod === 'cash_delivery' ? address.trim() : null,
        }),
      })
      setStep('success')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('common.loadError'))
    } finally {
      setSubmitting(false)
    }
  }

  const planName = t(`subscription.plans.${plan}`)
  const stepIndex = step === 'plan' ? 0 : 1

  if (step === 'success') {
    return (
      <div dir={isRTL ? 'rtl' : 'ltr'} style={{ backgroundColor: '#F7F2E8', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
        <div style={{ maxWidth: '480px', width: '100%', textAlign: 'center', backgroundColor: '#fff', borderRadius: '20px', padding: '48px 32px', border: '1.5px solid #e0dbd0', boxShadow: '0 8px 32px rgba(0,0,0,0.08)' }}>
          <div style={{ fontSize: '64px', marginBottom: '16px' }}>🎉</div>
          <h2 style={{ fontFamily: 'Georgia, serif', fontSize: '26px', color: '#1A2E0E', marginBottom: '12px' }}>
            {t('subscription.success.title')}
          </h2>
          <p style={{ fontSize: '15px', color: '#4a5a3e', lineHeight: 1.7, marginBottom: '24px' }}>
            {t(paymentMethod === 'cash_delivery' ? 'subscription.success.bodyCash' : 'subscription.success.body')}
          </p>
          <div style={{ backgroundColor: '#EBF2DE', borderRadius: '12px', padding: '16px', marginBottom: '24px' }}>
            <p style={{ fontSize: '14px', color: '#2D4A1E', fontWeight: '600', margin: 0 }}>
              {t('subscription.planLine', { plan: planName, price: prices[plan] })}
            </p>
          </div>
          <button onClick={() => navigate('/dashboard')} style={{
            width: '100%', backgroundColor: '#2D4A1E', color: '#fff', border: 'none',
            borderRadius: '10px', padding: '14px', fontSize: '15px', fontWeight: '600', cursor: 'pointer',
          }}>
            {t('subscription.goToDashboard')}
          </button>
        </div>
      </div>
    )
  }

  const planCard = (id: SubscriptionPlan, icon: string) => {
    const selected = plan === id
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => setPlan(id)}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') setPlan(id) }}
        style={{
          backgroundColor: '#fff', borderRadius: '16px', padding: '24px',
          border: `2px solid ${selected ? '#2D4A1E' : '#e0dbd0'}`,
          cursor: 'pointer', transition: 'all 0.2s', position: 'relative',
          boxShadow: selected ? '0 4px 16px rgba(45,74,30,0.15)' : 'none',
        }}
      >
        {id === 'annual' && savings > 0 && (
          <div style={{
            position: 'absolute', top: '-10px', insetInlineEnd: '16px',
            backgroundColor: '#f59e0b', color: '#fff', fontSize: '11px',
            fontWeight: '700', padding: '3px 12px', borderRadius: '20px',
          }}>
            {t('subscription.save', { percent: savings })}
          </div>
        )}
        <div style={{ fontSize: '28px', marginBottom: '8px' }}>{icon}</div>
        <h3 style={{ fontFamily: 'Georgia, serif', fontSize: '20px', color: '#1A2E0E', marginBottom: '4px' }}>{t(`subscription.plans.${id}`)}</h3>
        <div style={{ fontSize: '32px', fontWeight: '700', color: '#2D4A1E', fontFamily: 'Georgia, serif', marginBottom: '4px' }}>
          ${prices[id]}
          <span style={{ fontSize: '14px', fontWeight: '400', color: '#7a8a6e' }}>{t(`subscription.per.${id}`)}</span>
        </div>
        {id === 'annual' && (
          <div style={{ fontSize: '12px', color: '#7a8a6e', textDecoration: 'line-through', marginBottom: '8px' }}>
            {t('subscription.normally', { price: prices.monthly * 12 })}
          </div>
        )}
        <p style={{ fontSize: '13px', color: '#4a5a3e', lineHeight: 1.5 }}>{t(`subscription.planDesc.${id}`)}</p>
        {selected && (
          <div style={{ marginTop: '12px', fontSize: '12px', color: '#2D4A1E', fontWeight: '700', backgroundColor: '#EBF2DE', padding: '6px 12px', borderRadius: '20px', display: 'inline-block' }}>
            ✓ {t('subscription.selected')}
          </div>
        )}
      </div>
    )
  }

  return (
    <div dir={isRTL ? 'rtl' : 'ltr'} style={{ backgroundColor: '#F7F2E8', minHeight: '100vh' }}>
      <div style={{ backgroundColor: '#2D4A1E', padding: '40px 24px' }}>
        <div style={{ maxWidth: '680px', margin: '0 auto', textAlign: 'center' }}>
          <p style={{ color: '#A3C46C', fontSize: '12px', fontWeight: '700', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: '8px' }}>
            {t('subscription.eyebrow')}
          </p>
          <h1 style={{ color: '#F7F2E8', fontFamily: 'Georgia, serif', fontSize: '32px', fontWeight: '700', marginBottom: '10px' }}>
            {t('subscription.title')}
          </h1>
          <p style={{ color: 'rgba(247,242,232,0.7)', fontSize: '15px' }}>{t('subscription.subtitle')}</p>
        </div>
      </div>

      <div style={{ maxWidth: '680px', margin: '0 auto', padding: '40px 24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginBottom: '40px', flexWrap: 'wrap' }}>
          {[t('subscription.steps.plan'), t('subscription.steps.payment'), t('subscription.steps.confirm')].map((label, i) => (
            <div key={label} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{
                width: '32px', height: '32px', borderRadius: '50%',
                backgroundColor: i === stepIndex ? '#2D4A1E' : i < stepIndex ? '#5C8A2E' : '#e0dbd0',
                color: i <= stepIndex ? '#fff' : '#7a8a6e',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '14px', fontWeight: '700',
              }}>{i + 1}</div>
              <span style={{ fontSize: '13px', color: i === stepIndex ? '#1A2E0E' : '#7a8a6e', fontWeight: i === stepIndex ? '600' : '400' }}>
                {label}
              </span>
              {i < 2 && <div style={{ width: '40px', height: '2px', backgroundColor: '#e0dbd0' }} />}
            </div>
          ))}
        </div>

        {step === 'plan' && (
          <div>
            <h2 style={{ fontFamily: 'Georgia, serif', fontSize: '22px', color: '#1A2E0E', marginBottom: '24px', textAlign: 'center' }}>
              {t('subscription.selectPlan')}
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px', marginBottom: '32px' }}>
              {planCard('monthly', '🗓')}
              {planCard('annual', '⭐')}
            </div>

            <div style={{ backgroundColor: '#fff', borderRadius: '14px', border: '1.5px solid #e0dbd0', padding: '20px', marginBottom: '24px' }}>
              <p style={{ fontSize: '14px', fontWeight: '700', color: '#1A2E0E', marginBottom: '12px' }}>{t('subscription.included')}</p>
              {FEATURES.map(f => (
                <div key={f} style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ color: '#5C8A2E', fontWeight: '700' }}>✓</span>
                  <span style={{ fontSize: '14px', color: '#4a5a3e' }}>{t(`subscription.features.${f}`)}</span>
                </div>
              ))}
            </div>

            <button onClick={() => setStep('payment')} style={{
              width: '100%', backgroundColor: '#2D4A1E', color: '#fff', border: 'none',
              borderRadius: '12px', padding: '16px', fontSize: '16px', fontWeight: '600', cursor: 'pointer',
            }}>
              {t('subscription.continue')} {isRTL ? '←' : '→'}
            </button>
          </div>
        )}

        {step === 'payment' && (
          <div>
            <button onClick={() => setStep('plan')} style={{ background: 'none', border: 'none', color: '#5C8A2E', fontSize: '14px', cursor: 'pointer', marginBottom: '20px', fontWeight: '600', padding: 0 }}>
              {isRTL ? '→' : '←'} {t('subscription.backToPlans')}
            </button>

            <div style={{ backgroundColor: '#EBF2DE', borderRadius: '12px', padding: '16px', marginBottom: '28px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
              <div>
                <p style={{ fontSize: '13px', color: '#5C8A2E', fontWeight: '600', margin: 0 }}>{t('subscription.selectedPlan')}</p>
                <p style={{ fontSize: '18px', fontWeight: '700', color: '#1A2E0E', fontFamily: 'Georgia, serif', margin: '2px 0 0' }}>
                  {planName} — ${prices[plan]}
                </p>
              </div>
              <button onClick={() => setStep('plan')} style={{ background: 'none', border: '1.5px solid #5C8A2E', color: '#5C8A2E', borderRadius: '8px', padding: '6px 14px', fontSize: '13px', cursor: 'pointer', fontWeight: '600' }}>
                {t('subscription.change')}
              </button>
            </div>

            <h2 style={{ fontFamily: 'Georgia, serif', fontSize: '22px', color: '#1A2E0E', marginBottom: '20px' }}>
              {t('subscription.chooseMethod')}
            </h2>

            <div role="radiogroup" style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '24px' }}>
              {METHODS.map(id => {
                const selected = paymentMethod === id
                return (
                  <div
                    key={id}
                    role="radio"
                    aria-checked={selected}
                    tabIndex={0}
                    onClick={() => { setPaymentMethod(id); setError('') }}
                    onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { setPaymentMethod(id); setError('') } }}
                    style={{
                      backgroundColor: '#fff', borderRadius: '12px', padding: '16px 18px',
                      border: `2px solid ${selected ? '#2D4A1E' : '#e0dbd0'}`,
                      cursor: 'pointer', display: 'flex', gap: '14px', alignItems: 'center',
                    }}
                  >
                    <span style={{ fontSize: '24px' }}>{METHOD_ICONS[id]}</span>
                    <div style={{ flex: 1 }}>
                      <p style={{ fontSize: '15px', fontWeight: '600', color: '#1A2E0E', margin: 0 }}>{t(`subscription.methods.${id}.label`)}</p>
                      <p style={{ fontSize: '13px', color: '#7a8a6e', margin: '2px 0 0' }}>{t(`subscription.methods.${id}.desc`)}</p>
                    </div>
                    <div style={{
                      width: '20px', height: '20px', borderRadius: '50%',
                      border: `2px solid ${selected ? '#2D4A1E' : '#e0dbd0'}`,
                      backgroundColor: selected ? '#2D4A1E' : 'transparent',
                      flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      {selected && <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#fff' }} />}
                    </div>
                  </div>
                )
              })}
            </div>

            {needsProof && (
              <div style={{ backgroundColor: '#fff', borderRadius: '12px', border: '1.5px solid #e0dbd0', padding: '20px', marginBottom: '16px' }}>
                <p style={{ fontSize: '14px', fontWeight: '600', color: '#1A2E0E', marginBottom: '8px' }}>
                  {t('subscription.transferDetails')}
                </p>
                {!settings ? (
                  <Spinner size={20} />
                ) : transferNumber ? (
                  <div style={{ backgroundColor: '#EBF2DE', borderRadius: '8px', padding: '14px', marginBottom: '14px' }}>
                    <p style={{ fontSize: '14px', color: '#2D4A1E', margin: 0 }}>
                      {METHOD_ICONS[paymentMethod]} {t(`subscription.methods.${paymentMethod}.label`)}: <strong dir="ltr">{transferNumber}</strong>
                    </p>
                    <p style={{ fontSize: '13px', color: '#5C8A2E', margin: '4px 0 0', fontWeight: '600' }}>
                      {t('subscription.amount', { price: prices[plan] })}
                    </p>
                  </div>
                ) : (
                  <p style={{ fontSize: '13px', color: '#92400e', backgroundColor: '#fff8e1', padding: '10px 14px', borderRadius: '8px', marginBottom: '14px' }}>
                    {t('subscription.methodUnavailable')}
                  </p>
                )}
                <label htmlFor="proof" style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#1A2E0E', marginBottom: '8px' }}>
                  {t('subscription.uploadProof')} *
                </label>
                <input id="proof" type="file" accept="image/*" onChange={handleFileUpload} disabled={!transferNumber} style={{ fontSize: '14px', color: '#4a5a3e' }} />
                {proofLoading && <div style={{ marginTop: '10px' }}><Spinner size={18} /></div>}
                {proofFile && !proofLoading && (
                  <img src={proofFile} alt={t('subscription.proofAlt')} style={{ marginTop: '10px', width: '120px', height: '90px', objectFit: 'cover', borderRadius: '8px', border: '1.5px solid #e0dbd0', display: 'block' }} />
                )}
              </div>
            )}

            {paymentMethod === 'cash_delivery' && (
              <div style={{ backgroundColor: '#fff', borderRadius: '12px', border: '1.5px solid #e0dbd0', padding: '20px', marginBottom: '16px' }}>
                <label htmlFor="cash-address" style={{ display: 'block', fontSize: '14px', fontWeight: '600', color: '#1A2E0E', marginBottom: '12px' }}>
                  {t('subscription.collectionAddress')} *
                </label>
                <textarea
                  id="cash-address"
                  placeholder={t('subscription.addressPlaceholder')}
                  value={address}
                  maxLength={500}
                  onChange={e => setAddress(e.target.value)}
                  rows={3}
                  style={{ ...inputStyle, resize: 'vertical' }}
                />
                <p style={{ fontSize: '12px', color: '#7a8a6e', marginTop: '8px' }}>
                  {t('subscription.cashNote', { price: prices[plan] })}
                </p>
              </div>
            )}

            {error && (
              <p role="alert" style={{ color: '#c62828', fontSize: '13px', backgroundColor: '#fce4ec', padding: '10px 14px', borderRadius: '8px', marginBottom: '12px' }}>
                {error}
              </p>
            )}

            <button onClick={handleSubmit} disabled={submitting || proofLoading} style={{
              width: '100%', backgroundColor: submitting || !canSubmit ? '#7a8a6e' : '#2D4A1E', color: '#fff',
              border: 'none', borderRadius: '12px', padding: '16px', fontSize: '16px', fontWeight: '600',
              cursor: submitting ? 'not-allowed' : 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px',
            }}>
              {submitting ? <><Spinner size={20} color="#fff" /> {t('subscription.submitting')}</> : t('subscription.submit', { price: prices[plan] })}
            </button>
            <p style={{ fontSize: '12px', color: '#7a8a6e', textAlign: 'center', marginTop: '10px' }}>{t('subscription.reviewNote')}</p>
          </div>
        )}
      </div>
    </div>
  )
}

export default SubscriptionPage
