import { apiFetch } from '../lib/api'
import type { Order, OrderDetail, OrderStatus } from '../types/database.types'

export type VendorItemStatus = Exclude<OrderStatus, 'pending' | 'refunded'>

export const orderService = {
  // Orders placed by the signed-in customer
  async getMine() {
    const response = await apiFetch<{ data: Order[] }>('/api/orders/my')
    return response.data
  },

  // One order (by id or order number)
  async getOne(id: string) {
    const response = await apiFetch<{ data: OrderDetail }>(`/api/orders/${encodeURIComponent(id)}`)
    return response.data
  },

  async cancel(id: string) {
    const response = await apiFetch<{ data: Order }>(`/api/orders/${encodeURIComponent(id)}/cancel`, { method: 'POST' })
    return response.data
  },

  // Orders that contain the signed-in vendor's items
  async getVendorOrders(status?: string) {
    const suffix = status ? `?status=${encodeURIComponent(status)}` : ''
    const response = await apiFetch<{ data: Order[] }>(`/api/vendor/orders${suffix}`)
    return response.data
  },

  async updateItemStatus(itemId: string, status: VendorItemStatus, trackingNumber?: string | null) {
    const response = await apiFetch<{ data: { id: string; vendor_status: OrderStatus; tracking_number: string | null } }>(
      `/api/vendor/orders/${itemId}/status`,
      { method: 'PATCH', body: JSON.stringify({ status, trackingNumber }) },
    )
    return response.data
  },
}
