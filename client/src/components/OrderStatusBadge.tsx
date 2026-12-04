import { useTranslation } from 'react-i18next'
import type { OrderStatus, PaymentStatus } from '../types/database.types'

const COLORS: Record<string, { bg: string; fg: string }> = {
  pending: { bg: '#fff8e1', fg: '#92400e' },
  confirmed: { bg: '#e3f2fd', fg: '#1565c0' },
  processing: { bg: '#ede7f6', fg: '#5e35b1' },
  shipped: { bg: '#e0f2f1', fg: '#00695c' },
  delivered: { bg: '#EBF2DE', fg: '#2D4A1E' },
  cancelled: { bg: '#fce4ec', fg: '#c62828' },
  refunded: { bg: '#f5f5f5', fg: '#616161' },
  paid: { bg: '#EBF2DE', fg: '#2D4A1E' },
  failed: { bg: '#fce4ec', fg: '#c62828' },
}

export default function OrderStatusBadge({ status, kind = 'order' }: { status: OrderStatus | PaymentStatus; kind?: 'order' | 'payment' }) {
  const { t } = useTranslation()
  const c = COLORS[status] || COLORS.pending
  return (
    <span style={{ display: 'inline-block', padding: '4px 10px', borderRadius: '20px', fontSize: '12px', fontWeight: 700, backgroundColor: c.bg, color: c.fg, whiteSpace: 'nowrap' }}>
      {t(kind === 'payment' ? `orders.payment.${status}` : `orders.status.${status}`)}
    </span>
  )
}
