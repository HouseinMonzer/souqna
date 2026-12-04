import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { orderService } from '../api/orders'
import { Spinner } from '../components/ui'
import OrderStatusBadge from '../components/OrderStatusBadge'
import type { Order } from '../types/database.types'

function OrdersPage() {
  const { t, i18n } = useTranslation()
  const isRTL = i18n.language?.startsWith('ar')
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    document.title = `${t('orders.myOrders')} | SouQna`
  }, [t])

  useEffect(() => {
    orderService.getMine()
      .then(setOrders)
      .catch(err => setError(err instanceof Error ? err.message : t('common.loadError')))
      .finally(() => setLoading(false))
  }, [t])

  const dateFmt = new Intl.DateTimeFormat(isRTL ? 'ar-LB' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

  return (
    <div style={{ backgroundColor: '#F7F2E8', minHeight: '100vh' }} dir={isRTL ? 'rtl' : 'ltr'}>
      <div style={{ backgroundColor: '#2D4A1E', padding: '32px 24px' }}>
        <div style={{ maxWidth: '900px', margin: '0 auto' }}>
          <h1 style={{ color: '#F7F2E8', fontFamily: 'Georgia, serif', fontSize: '28px', fontWeight: 700, margin: 0 }}>{t('orders.myOrders')}</h1>
          <p style={{ color: 'rgba(247,242,232,0.65)', fontSize: '14px', marginTop: '6px' }}>{t('orders.subtitle')}</p>
        </div>
      </div>

      <div style={{ maxWidth: '900px', margin: '0 auto', padding: '28px 24px' }}>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '60px 0' }}><Spinner size={32} /></div>
        ) : error ? (
          <p role="alert" style={{ color: '#c62828', backgroundColor: '#fce4ec', padding: '12px 16px', borderRadius: '10px' }}>{error}</p>
        ) : orders.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px 24px', backgroundColor: '#fff', borderRadius: '16px', border: '1.5px solid #e0dbd0' }}>
            <div style={{ fontSize: '48px', marginBottom: '12px' }}>📦</div>
            <p style={{ fontSize: '18px', fontWeight: 600, color: '#1A2E0E', marginBottom: '8px' }}>{t('orders.empty')}</p>
            <Link to="/shop" style={{ display: 'inline-block', marginTop: '12px', backgroundColor: '#2D4A1E', color: '#fff', padding: '11px 24px', borderRadius: '8px', textDecoration: 'none', fontWeight: 600 }}>
              {t('cart.startShopping')}
            </Link>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {orders.map(order => {
              const items = order.order_items || []
              const stores = Array.from(new Set(items.map(i => i.vendors?.store_name).filter(Boolean)))
              return (
                <Link key={order.id} to={`/orders/${order.id}`} style={{ textDecoration: 'none', backgroundColor: '#fff', borderRadius: '14px', border: '1.5px solid #e0dbd0', padding: '18px 20px', display: 'flex', gap: '16px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', flexShrink: 0 }}>
                    {items.slice(0, 3).map((item, idx) => (
                      <div key={item.id} style={{ width: '52px', height: '52px', borderRadius: '10px', overflow: 'hidden', backgroundColor: '#EBF2DE', border: '2px solid #fff', marginInlineStart: idx ? '-14px' : 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px' }}>
                        {item.product_image ? <img src={item.product_image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : '📦'}
                      </div>
                    ))}
                  </div>
                  <div style={{ flex: 1, minWidth: '180px' }}>
                    <p style={{ margin: 0, fontWeight: 700, color: '#1A2E0E', fontSize: '15px' }}>{order.order_number}</p>
                    <p style={{ margin: '3px 0 0', fontSize: '13px', color: '#7a8a6e' }}>
                      {dateFmt.format(new Date(order.created_at))} · {t('orders.itemCount', { count: items.reduce((n, i) => n + i.quantity, 0) })}
                      {stores.length > 0 && ` · ${stores.join(', ')}`}
                    </p>
                  </div>
                  <OrderStatusBadge status={order.status} />
                  <span style={{ fontFamily: 'Georgia, serif', fontWeight: 700, fontSize: '17px', color: '#1A2E0E', minWidth: '80px', textAlign: 'end' }}>
                    ${Number(order.total).toFixed(2)}
                  </span>
                </Link>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

export default OrdersPage
