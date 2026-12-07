import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import type { Category } from '../types/database.types'

/** Translated category name: categoryNames.<slug> when the locale has it, else the name stored in the database. */
export function useCategoryName() {
  const { t } = useTranslation()
  return useCallback(
    (category: Pick<Category, 'name'> & { slug?: string | null }) =>
      category.slug ? t(`categoryNames.${category.slug}`, { defaultValue: category.name }) : category.name,
    [t],
  )
}
