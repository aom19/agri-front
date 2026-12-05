import { resourceCategoryOptions } from '../schemas/resource.schema'

/** Etichetele categoriilor de resurse (`resources.category`), în ordinea de afișare. */
export const RESOURCE_CATEGORY_LABELS: Record<string, string> = Object.fromEntries(
  resourceCategoryOptions.map((option) => [option.value, option.label])
)

export function resourceCategoryLabel(category: string | null | undefined): string {
  if (!category) return '-'
  return RESOURCE_CATEGORY_LABELS[category] ?? category
}
