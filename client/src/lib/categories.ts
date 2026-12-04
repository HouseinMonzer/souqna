import type { TFunction } from 'i18next'
import type { Category } from '../types/database.types'

// Categories live in the database with English names; known slugs get a translation
// under categoryNames.<slug>, anything new falls back to the stored name.
export function categoryLabel(t: TFunction, category: Pick<Category, 'slug' | 'name'>) {
  return t(`categoryNames.${category.slug}`, { defaultValue: category.name })
}

export type CategoryWithCount = Category & { product_count?: number }
