import { apiFetch } from '../lib/api'

export interface Review {
  id: string
  product_id: string
  rating: number
  comment: string | null
  author: string
  created_at: string
  updated_at: string
}

export interface ReviewPage {
  data: Review[]
  total: number
  page: number
  totalPages: number
  summary: { average: number; count: number; distribution: Record<1 | 2 | 3 | 4 | 5, number> }
  mine: Review | null
  canReview: boolean
}

export const reviewService = {
  list: (productId: string, page = 1) => apiFetch<ReviewPage>(`/api/products/${encodeURIComponent(productId)}/reviews?page=${page}`),
  async save(productId: string, rating: number, comment: string) {
    const res = await apiFetch<{ data: Review }>(`/api/products/${encodeURIComponent(productId)}/reviews`, {
      method: 'POST',
      body: JSON.stringify({ rating, comment: comment.trim() || null }),
    })
    return res.data
  },
  removeMine: (productId: string) => apiFetch(`/api/products/${encodeURIComponent(productId)}/reviews/mine`, { method: 'DELETE' }),
}
