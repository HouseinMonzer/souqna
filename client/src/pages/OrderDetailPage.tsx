import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { orderService } from '../api/orders'
import { Spinner } from '../components/ui'
import OrderStatusBadge from '../components/OrderStatusBadge'
import type { OrderDetail, OrderItem } from '../types/database.types'

const STEPS = ['pending', 'confirmed', 'shipped', 'delivered'] as const

function Progress({ status }: { status: string }) {
  const { t } = useTranslation()
  if (status === 'cancelled' || status === 'refunded') return null
  const current = status === 'processing' ? 1 : Math.max(STEPS.indexOf(status as typeof STEPS[number]), 0)
  return (
    <ol style={{ display: 'flex', listStyle: 'none', padding: 0, margin: '0 0 24px', gap: '6px' }}>
      {STEPS.map((step, idx) => (
        <li key={step} style={{ flex: 1, textAlign: 'center' }}>
          <div style={{ height: '6px', borderRadius: '3px', backgroundColor: idx <= current ? '#5C8A2E' : '#e0dbd0', marginBottom: '6px' }} />
          <span style={{ fontSize: '12px', fontWeight: idx === current ? 700 : 500, color: idx <= current ? '#2D4A1E' : '#9aa38e' }}>{t(`orders.status.${step}`)}</span>
        </li>
      ))}
    </ol>
  )
}

function OrderDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { t, i18n } = useTranslation()
  const isRTL = i18n.language?.startsWith('ar')
  const [order, setOrder] = useState<OrderDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [cancelling, setCancelling] = useState(false)

  useEffect(() => {
    if (!id) return
    orderService.getOne(id)
      .then(o => { setOrder(o); document.title = `${o.order_number} | SouQna` })
      .catch(err => setError(err instanceof Error ? err.message : t('common.loadError')))
      .finally(() => setLoading(false))
  }, [id, t])

  const handleCancel = async () => {
    if (!order || !window.confirm(t('orders.cancelConfirm'))) return
    setCancelling(true)
    setError('')
    try {
      await orderService.cancel(order.id)
      setOrder(await orderService.getOne(order.id))
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.loadError'))
    } finally {
      setCancelling(false)
    }
  }

  if (loading) {
    return <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Spinner size={32} /></div>
  }

  if (!order) {
    return (
      <div style={{ minHeight: '60vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px', padding: '24px' }} dir={isRTL ? 'rtl' : 'ltr'}>
        <p style={{ fontSize: '18px', color: '#1A2E0E', fontWeight: 600 }}>{error || t('orders.notFound')}</p>
        <Link to="/orders" style={{ color: '#5C8A2E', fontWeight: 600 }}>{t('orders.backToOrders')}</Link>
      </div>
    )
  }

  // Group items by store so each vendor's part is shown together
  const groups = (order.order_items || []).reduce<Record<string, OrderItem[]>>((acc, item) => {
    (acc[item.vendor_id] ||= []).push(item)
    return acc
  }, {})
  const dateFmt = new Intl.DateTimeFormat(isRTL ? 'ar-LB' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' })
  const card: React.CSSProperties = { backgroundColor: '#fff', borderRadius: '16px', border: '1.5px solid #e0dbd0', padding: '22px' }

  return (
    <div style={{ backgroundColor: '#F7F2E8', minHeight: '100vh' }} dir={isRTL ? 'rtl' : 'ltr'}>
      <div style={{ backgroundColor: '#2D4A1E', padding: '28px 24px' }}>
        <div style={{ maxWidth: '900px', margin: '0 auto' }}>
          <Link to="/orders" style={{ color: 'rgba(255,255,255,0.7)', fontSize: '13px', textDecoration: 'none', fontWeight: 600 }}>
            {isRTL ? '→' : '←'} {t('orders.backToOrders')}
          </Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginTop: '8px' }}>
            <h1 style={{ color: '#F7F2E8', fontFamily: 'Georgia, serif', fontSize: '24px', margin: 0 }}>{order.order_number}</h1>
            <OrderStatusBadge status={order.status} />
          </div>
          <p style={{ color: 'rgba(247,242,232,0.65)', fontSize: '13px', marginTop: '4px' }}>{dateFmt.format(new Date(order.created_at))}</p>
        </div>
      </div>

      <div style={{ maxWidth: '900px', margin: '0 auto', padding: '28px 24px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
        {error && <p role="alert" style={{ color: '#c62828', backgroundColor: '#fce4ec', padding: '12px 16px', borderRadius: '10px', margin: 0 }}>{error}</p>}

        <div style={card}>
          <Progress status={order.status} />
          {Object.entries(groups).map(([vendorId, items]) => {
            const vendor = items[0].vendors
            return (
              <div key={vendorId} style={{ borderTop: '1px solid #f0ece4', paddingTop: '14px', marginTop: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
                  {vendor ? (
                    <Link to={`/vendors/${vendor.slug}`} style={{ fontWeight: 700, color: '#2D4A1E', textDecoration: 'none' }}>🏪 {vendor.store_name}</Link>
                  ) : <span />}
                  {vendor?.whatsapp && (
                    <a href={`https://wa.me/${vendor.whatsapp.replace(/[^\d]/g, '')}`} target="_blank" rel="noreferrer" style={{ fontSize: '13px', color: '#25a244', fontWeight: 600, textDecoration: 'none' }}>
                      💬 {t('orders.contactVendor')}
                    </a>
                  )}
                </div>
                {items.map(item => (
                  <div key={item.id} style={{ display: 'flex', gap: '12px', alignItems: 'center', padding: '8px 0' }}>
                    <div style={{ width: '56px', height: '56px', borderRadius: '10px', overflow: 'hidden', backgroundColor: '#EBF2DE', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '22px' }}>
                      {item.product_image ? <img src={item.product_image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : '📦'}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      {item.product_slug
                        ? <Link to={`/product/${item.product_slug}`} style={{ fontWeight: 600, color: '#1A2E0E', textDecoration: 'none' }}>{item.product_name}</Link>
                        : <span style={{ fontWeight: 600, color: '#1A2E0E' }}>{item.product_name}</span>}
                      <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#7a8a6e' }}>
                        {item.variant_info ? `${item.variant_info} · ` : ''}× {item.quantity} · ${Number(item.unit_price).toFixed(2)}
                        {item.tracking_number && ` · ${t('orders.tracking')}: ${item.tracking_number}`}
                      </p>
                    </div>
                    <OrderStatusBadge status={item.vendor_status} />
                    <span style={{ fontWeight: 700, color: '#1A2E0E', minWidth: '70px', textAlign: 'end' }}>${Number(item.total_price).toFixed(2)}</span>
                  </div>
                ))}
              </div>
            )
          })}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '18px' }}>
          <div style={card}>
            <h2 style={{ fontFamily: 'Georgia, serif', fontSize: '17px', color: '#1A2E0E', margin: '0 0 12px' }}>{t('checkout.shippingInfo')}</h2>
            <p style={{ margin: 0, color: '#4a5a3e', lineHeight: 1.7, fontSize: '14px' }}>
              {order.shipping_name}<br />{order.shipping_address}<br />{order.shipping_city}<br />{order.shipping_phone}
            </p>
            {order.customer_note && <p style={{ marginTop: '10px', fontSize: '13px', color: '#7a8a6e' }}>📝 {order.customer_note}</p>}
          </div>
          <div style={card}>
            <h2 style={{ fontFamily: 'Georgia, serif', fontSize: '17px', color: '#1A2E0E', margin: '0 0 12px' }}>{t('orders.summary')}</h2>
            {[
              [t('cart.subtotal'), order.subtotal],
              [t('checkout.shipping'), order.shipping_cost],
            ].map(([label, value]) => (
              <div key={String(label)} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', color: '#4a5a3e', marginBottom: '6px' }}>
                <span>{label}</span><span>${Number(value).toFixed(2)}</span>
              </div>
            ))}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '17px', fontWeight: 700, color: '#1A2E0E', borderTop: '1px solid #e0dbd0', paddingTop: '10px', marginTop: '6px' }}>
              <span>{t('checkout.total')}</span><span style={{ fontFamily: 'Georgia, serif' }}>${Number(order.total).toFixed(2)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px', fontSize: '13px', color: '#7a8a6e' }}>
              <span>{t('checkout.cashOnDelivery')}</span>
              <OrderStatusBadge status={order.payment_status} kind="payment" />
            </div>
          </div>
        </div>

        {order.can_cancel && (
          <button onClick={handleCancel} disabled={cancelling} style={{ alignSelf: 'flex-start', backgroundColor: '#fff', color: '#c62828', border: '1.5px solid #e57373', borderRadius: '10px', padding: '11px 22px', fontSize: '14px', fontWeight: 600, cursor: cancelling ? 'wait' : 'pointer' }}>
            {cancelling ? t('common.loading') : t('orders.cancelOrder')}
          </button>
        )}
      </div>
    </div>
  )
}

export default OrderDetailPage
