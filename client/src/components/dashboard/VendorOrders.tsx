import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { orderService, type VendorItemStatus } from '../../api/orders'
import { Spinner } from '../ui'
import OrderStatusBadge from '../OrderStatusBadge'
import type { Order, OrderItem, OrderStatus } from '../../types/database.types'

// Buttons a vendor sees for an item, by its current status (mirrors the server rules)
const NEXT_ACTIONS: Partial<Record<OrderStatus, VendorItemStatus[]>> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipped', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
}

const FILTERS = ['', 'pending', 'confirmed', 'shipped', 'delivered', 'cancelled'] as const

export default function VendorOrders() {
  const { t, i18n } = useTranslation()
  const isRTL = i18n.language?.startsWith('ar')
  const [orders, setOrders] = useState<Order[]>([])
  const [filter, setFilter] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyItem, setBusyItem] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setOrders(await orderService.getVendorOrders(filter || undefined))
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.loadError'))
    } finally {
      setLoading(false)
    }
  }, [filter, t])

  useEffect(() => { load() }, [load])

  const act = async (item: OrderItem, status: VendorItemStatus) => {
    if (status === 'cancelled' && !window.confirm(t('vendorOrders.cancelConfirm'))) return
    let tracking: string | null | undefined
    if (status === 'shipped') {
      const value = window.prompt(t('vendorOrders.trackingPrompt'), item.tracking_number || '')
      if (value === null) return
      tracking = value.trim() || null
    }
    setBusyItem(item.id)
    setError('')
    try {
      await orderService.updateItemStatus(item.id, status, tracking)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.loadError'))
    } finally {
      setBusyItem(null)
    }
  }

  const dateFmt = new Intl.DateTimeFormat(isRTL ? 'ar-LB' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' })
  const actionStyle = (status: VendorItemStatus): React.CSSProperties => ({
    border: 'none', borderRadius: '7px', padding: '7px 12px', fontSize: '12px', fontWeight: 700, cursor: 'pointer',
    backgroundColor: status === 'cancelled' ? '#fce4ec' : '#2D4A1E',
    color: status === 'cancelled' ? '#c62828' : '#fff',
  })

  return (
    <div>
      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '16px' }}>
        {FILTERS.map(f => (
          <button key={f || 'all'} onClick={() => setFilter(f)} style={{
            padding: '7px 14px', borderRadius: '20px', fontSize: '13px', cursor: 'pointer',
            border: filter === f ? '1.5px solid #2D4A1E' : '1.5px solid #e0dbd0',
            backgroundColor: filter === f ? '#2D4A1E' : '#fff', color: filter === f ? '#fff' : '#1A2E0E',
          }}>
            {f ? t(`orders.status.${f}`) : t('vendorOrders.all')}
          </button>
        ))}
      </div>

      {error && <p role="alert" style={{ color: '#c62828', backgroundColor: '#fce4ec', padding: '10px 14px', borderRadius: '8px' }}>{error}</p>}

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '40px 0' }}><Spinner size={28} /></div>
      ) : orders.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '50px 0', backgroundColor: '#fff', borderRadius: '14px', border: '1.5px solid #e0dbd0' }}>
          <p style={{ fontSize: '40px', marginBottom: '10px' }}>🧾</p>
          <p style={{ fontSize: '15px', color: '#1A2E0E', fontWeight: 600 }}>{t('vendorOrders.empty')}</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {orders.map(order => {
            const items = order.order_items || []
            const myTotal = items.reduce((sum, i) => sum + Number(i.total_price), 0)
            return (
              <div key={order.id} style={{ backgroundColor: '#fff', borderRadius: '14px', border: '1.5px solid #e0dbd0', padding: '18px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap', marginBottom: '10px' }}>
                  <div>
                    <p style={{ margin: 0, fontWeight: 700, color: '#1A2E0E' }}>{order.order_number}</p>
                    <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#7a8a6e' }}>{dateFmt.format(new Date(order.created_at))}</p>
                  </div>
                  <span style={{ fontFamily: 'Georgia, serif', fontWeight: 700, fontSize: '17px', color: '#1A2E0E' }}>${myTotal.toFixed(2)}</span>
                </div>

                <div style={{ backgroundColor: '#f8faf5', borderRadius: '10px', padding: '10px 12px', fontSize: '13px', color: '#4a5a3e', marginBottom: '10px', lineHeight: 1.6 }}>
                  <strong>{order.shipping_name}</strong> · <a href={`tel:${order.shipping_phone}`} style={{ color: '#2D4A1E' }}>{order.shipping_phone}</a><br />
                  {order.shipping_address}, {order.shipping_city}
                  {order.customer_note && <><br />📝 {order.customer_note}</>}
                </div>

                {items.map(item => (
                  <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 0', borderTop: '1px solid #f0ece4', flexWrap: 'wrap' }}>
                    <div style={{ width: '44px', height: '44px', borderRadius: '8px', overflow: 'hidden', backgroundColor: '#EBF2DE', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {item.product_image ? <img src={item.product_image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : '📦'}
                    </div>
                    <div style={{ flex: 1, minWidth: '140px' }}>
                      <p style={{ margin: 0, fontWeight: 600, fontSize: '14px', color: '#1A2E0E' }}>{item.product_name}</p>
                      <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#7a8a6e' }}>
                        {item.variant_info ? `${item.variant_info} · ` : ''}× {item.quantity}
                        {item.tracking_number && ` · ${t('orders.tracking')}: ${item.tracking_number}`}
                      </p>
                    </div>
                    <OrderStatusBadge status={item.vendor_status} />
                    <div style={{ display: 'flex', gap: '6px' }}>
                      {busyItem === item.id ? <Spinner size={18} /> : (NEXT_ACTIONS[item.vendor_status] || []).map(next => (
                        <button key={next} onClick={() => act(item, next)} style={actionStyle(next)}>
                          {t(`vendorOrders.action.${next}`)}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
