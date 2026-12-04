import type { Product, ProductCard } from '../types/database.types'

// Converts an API product into the smaller shape the cart stores.
export function toCartProduct(product: Product): ProductCard | null {
  const vendor = product.vendor || product.vendors
  if (!vendor) return null
  const primaryImage = product.primary_image
    || product.product_images?.find(img => img.is_primary)?.image_url
    || product.product_images?.[0]?.image_url
    || null
  const category = product.category || product.categories
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    price: product.price,
    compare_price: product.compare_price,
    rating: product.rating,
    total_reviews: product.total_reviews,
    total_sold: product.total_sold,
    featured: product.featured,
    primary_image: primaryImage,
    vendor: { id: vendor.id, store_name: vendor.store_name, slug: vendor.slug, logo_url: vendor.logo_url } as ProductCard['vendor'],
    category: category ? { id: category.id, name: category.name } : null,
  }
}
