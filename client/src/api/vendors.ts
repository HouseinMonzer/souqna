import { apiFetch } from '../lib/api'
import type { Vendor } from '../types/database.types'

// Shape used by vendor cards on the Vendors and Home pages
export interface VendorType {
  id: string
  slug: string
  name: string
  initials: string
  logoUrl?: string | null
  coverUrl?: string | null
  category: string
  description: string
  rating: number
  sales: number
  products: number
  location: string
  joined: string
  color: string
}

const vendorColors = ['#5C8A2E', '#2D4A1E', '#A3C46C', '#6D9F3B', '#8AA65A', '#4F7A22']

function getInitials(name: string): string {
  return name
    .split(' ')
    .map(word => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

function getColor(index: number): string {
  return vendorColors[index % vendorColors.length]
}

export const vendorService = {
  // Public list of active stores
  async getAll() {
    const response = await apiFetch<{ data: Vendor[] }>('/api/vendors')
    return response.data
  },

  async getBySlug(slug: string) {
    try {
      const response = await apiFetch<{ data: Vendor | null }>(`/api/vendors/slug/${encodeURIComponent(slug)}`)
      return response.data
    } catch (error) {
      console.warn('Failed to fetch vendor:', error)
      return null
    }
  },
}

export async function fetchVendors(): Promise<VendorType[]> {
  const data = await vendorService.getAll()
  return data.map((vendor, index) => ({
    id: vendor.id,
    slug: vendor.slug,
    name: vendor.business_name || vendor.store_name || 'Unnamed Vendor',
    initials: getInitials(vendor.business_name || vendor.store_name || 'Vendor'),
    logoUrl: vendor.logo_url ?? null,
    coverUrl: vendor.cover_url ?? null,
    category: vendor.category || vendor.mission || 'General',
    description: vendor.description || '',
    rating: Number(vendor.rating || 0),
    sales: Number(vendor.total_sales || 0),
    products: Number(vendor.products_count || 0),
    location: vendor.location || 'Lebanon',
    joined: vendor.joined_at ? new Date(vendor.joined_at).getFullYear().toString() : '2024',
    color: getColor(index),
  }))
}
