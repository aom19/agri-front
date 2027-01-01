import type { Crop, CropVariety, FieldCrop, Season } from '../../../api/crops.api'

/** Un sezon pe graficul de randament: fără `yieldPerHa` când cultura nu s-a recoltat (încă). */
export type SeasonPoint = {
  seasonId: number
  label: string
  name: string
  areaHa: number
  yieldPerHa: number | null
  /** Cultura e încă deschisă pe cel puțin un teren. */
  growing: boolean
}

/** O cultură din catalog, cu hibrizii ei și cu ce s-a semănat în sezonul curent. */
export type CatalogCrop = {
  crop: Crop
  varieties: CropVariety[]
  /** Hibrizii găsiți de căutare, când numele culturii nu se potrivește. */
  matches: CropVariety[]
  seasonAreaHa: number
  seasonFields: number
  everSown: boolean
}

/** „Sezon 2025/2026” → „25/26”; alt nume rămâne cum e. */
export function shortSeasonName(name: string) {
  const years = /\d{2}(\d{2})\s*[/-]\s*\d{2}(\d{2})/.exec(name)
  return years ? `${years[1]}/${years[2]}` : name
}

function normalize(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export function sumArea(items: FieldCrop[]) {
  return items.reduce((total, item) => total + (item.planted_area_ha ?? 0), 0)
}

/** Randamentul ponderat cu suprafața, doar din culturile închise cu producție (ca în API). */
export function weightedYield(items: FieldCrop[]) {
  const harvested = items.filter(
    (item) =>
      item.status === 'closed' && item.production_total != null && (item.planted_area_ha ?? 0) > 0
  )
  const area = sumArea(harvested)
  if (area <= 0) return null
  return harvested.reduce((total, item) => total + (item.production_total ?? 0), 0) / area
}

/** Randamentul pe sezoane, în ordinea lor, doar sezoanele în care s-a semănat. */
export function yieldBySeason(items: FieldCrop[], seasons: Season[]): SeasonPoint[] {
  return [...seasons]
    .sort((a, b) => a.start_date.localeCompare(b.start_date))
    .flatMap((season) => {
      const sown = items.filter((item) => item.season_id === season.id)
      if (sown.length === 0) return []
      return [
        {
          seasonId: season.id,
          label: shortSeasonName(season.name),
          name: season.name,
          areaHa: sumArea(sown),
          yieldPerHa: weightedYield(sown),
          growing: sown.some((item) => item.status === 'open'),
        },
      ]
    })
}

/**
 * Culturile catalogului, cele semănate în sezon primele, după suprafață. Căutarea ține cont de
 * numele culturii și de numele hibrizilor și nu cere diacritice.
 */
export function buildCatalog(
  crops: Crop[],
  varieties: CropVariety[],
  fieldCrops: FieldCrop[],
  seasonId: number | undefined,
  search: string
): CatalogCrop[] {
  const query = normalize(search)
  return crops
    .flatMap((crop) => {
      const own = varieties.filter((variety) => variety.crop_id === crop.id)
      const byName = normalize(crop.name).includes(query)
      const matches =
        query && !byName ? own.filter((variety) => normalize(variety.name).includes(query)) : []
      if (!byName && matches.length === 0) return []
      const sown = fieldCrops.filter((item) => item.crop_id === crop.id)
      const inSeason = sown.filter((item) => item.season_id === seasonId)
      return [
        {
          crop,
          varieties: own,
          matches,
          seasonAreaHa: sumArea(inSeason),
          seasonFields: inSeason.length,
          everSown: sown.length > 0,
        },
      ]
    })
    .sort((a, b) => b.seasonAreaHa - a.seasonAreaHa || a.crop.name.localeCompare(b.crop.name, 'ro'))
}

export type VarietySort = 'yield' | 'area' | 'name'

export function sortVarieties(varieties: CropVariety[], sort: VarietySort) {
  return [...varieties].sort((a, b) => {
    const byName = a.name.localeCompare(b.name, 'ro')
    if (sort === 'yield') return (b.avg_yield_per_ha ?? -1) - (a.avg_yield_per_ha ?? -1) || byName
    if (sort === 'area') return b.total_area_ha - a.total_area_ha || byName
    return byName
  })
}
