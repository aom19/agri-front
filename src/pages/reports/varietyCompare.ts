import type {
  CostBreakdown,
  ReportVarietyComparison,
  ReportVarietySeasonStat,
} from '../../api/reports.api'

/** Câți hibrizi încap odată în comparație: câte culori distincte are paleta graficelor. */
export const MAX_COMPARED = 8

export type VarietyOption = { id: number; name: string; kind: string }

/** `common`: doar sezoanele recoltate la toți hibrizii aleși; `all`: toate; altfel un sezon. */
export type SeasonScope = 'common' | 'all' | number

export type VarietySummary = {
  id: number
  /** Sezoanele din comparație în care hibridul a fost recoltat. */
  seasonIds: number[]
  fields: number
  plantedArea: number
  harvestedArea: number
  production: number
  compromised: number
  yieldPerHa: number | null
  /** Randamentul față de media culturii din aceleași sezoane, în procente (+5 = cu 5% peste). */
  vsCropPercent: number | null
  costPerHa: number | null
  costParts: Record<keyof CostBreakdown, number | null>
  costPerUnit: number | null
  revenuePerHa: number | null
  profitPerHa: number | null
}

const sum = (rows: ReportVarietySeasonStat[], value: (row: ReportVarietySeasonStat) => number) =>
  rows.reduce((total, row) => total + value(row), 0)

const ratio = (part: number, total: number) => (total > 0 ? part / total : null)

/** Hibrizii culturii, cei mai semănați primii; ordinea dă și culoarea lor în grafice. */
export function varietyOptions(report: ReportVarietyComparison): VarietyOption[] {
  const area = new Map<number, number>()
  const options = new Map<number, VarietyOption>()
  for (const row of report.rows) {
    if (row.variety_id == null) continue
    area.set(row.variety_id, (area.get(row.variety_id) ?? 0) + row.planted_area_ha)
    options.set(row.variety_id, {
      id: row.variety_id,
      name: row.variety_name,
      kind: row.variety_kind,
    })
  }
  return [...options.values()].sort(
    (a, b) => area.get(b.id)! - area.get(a.id)! || a.name.localeCompare(b.name, 'ro')
  )
}

/** Sezoanele în care s-a recoltat cultura, pe orice teren. */
export function harvestedSeasons(report: ReportVarietyComparison) {
  return report.seasons.filter((season) =>
    report.rows.some((row) => row.season_id === season.id && row.harvested_area_ha > 0)
  )
}

function seasonsOf(report: ReportVarietyComparison, varietyId: number) {
  return report.rows
    .filter((row) => row.variety_id === varietyId && row.harvested_area_ha > 0)
    .map((row) => row.season_id)
}

/**
 * La deschidere se compară hibrizii din ultimul sezon recoltat: cei scoși din cultură au alți ani
 * și ar strica comparația. Dacă acolo e unul singur, intră toți.
 */
export function defaultVarieties(report: ReportVarietyComparison, options: VarietyOption[]) {
  const last = harvestedSeasons(report).at(-1)
  const recent = options.filter((option) => last && seasonsOf(report, option.id).includes(last.id))
  return (recent.length > 1 ? recent : options).slice(0, MAX_COMPARED).map((option) => option.id)
}

/** Sezoanele în care toți hibrizii aleși au fost recoltați. */
export function commonSeasons(report: ReportVarietyComparison, varietyIds: number[]) {
  return harvestedSeasons(report).filter((season) =>
    varietyIds.every((id) => seasonsOf(report, id).includes(season.id))
  )
}

export function summarizeVariety(
  report: ReportVarietyComparison,
  varietyId: number,
  seasonIds: number[]
): VarietySummary {
  const rows = report.rows.filter(
    (row) => row.variety_id === varietyId && seasonIds.includes(row.season_id)
  )
  const harvested = rows.filter((row) => row.harvested_area_ha > 0)
  const area = sum(harvested, (row) => row.harvested_area_ha)
  const production = sum(harvested, (row) => row.production_total)
  const cost = sum(harvested, (row) => row.real_cost)

  // producția pe care ar fi dat-o aceleași hectare la media culturii din fiecare sezon
  const expected = sum(
    harvested,
    (row) => row.harvested_area_ha * (cropYield(report, row.season_id) ?? 0)
  )
  // venitul și profitul: doar din sezoanele în care s-a vândut recoltă
  const sold = harvested.filter((row) => row.revenue != null)
  const soldArea = sum(sold, (row) => row.harvested_area_ha)
  const revenue = sum(sold, (row) => row.revenue ?? 0)

  return {
    id: varietyId,
    seasonIds: harvested.map((row) => row.season_id),
    fields: sum(rows, (row) => row.fields_count),
    plantedArea: sum(rows, (row) => row.planted_area_ha),
    harvestedArea: area,
    production,
    compromised: sum(rows, (row) => row.compromised_fields),
    yieldPerHa: ratio(production, area),
    vsCropPercent: expected > 0 ? (production / expected - 1) * 100 : null,
    costPerHa: cost > 0 ? ratio(cost, area) : null,
    costParts: {
      consumables_cost: ratio(
        sum(harvested, (row) => row.consumables_cost),
        area
      ),
      fuel_cost: ratio(
        sum(harvested, (row) => row.fuel_cost),
        area
      ),
      labour_cost: ratio(
        sum(harvested, (row) => row.labour_cost),
        area
      ),
      machine_cost: ratio(
        sum(harvested, (row) => row.machine_cost),
        area
      ),
    },
    costPerUnit: cost > 0 ? ratio(cost, production) : null,
    revenuePerHa: ratio(revenue, soldArea),
    profitPerHa: ratio(revenue - sum(sold, (row) => row.real_cost), soldArea),
  }
}

/** Randamentul culturii într-un sezon, pe toate terenurile recoltate, cu sau fără hibrid ales. */
export function cropYield(report: ReportVarietyComparison, seasonId: number) {
  const rows = report.rows.filter((row) => row.season_id === seasonId)
  return ratio(
    sum(rows, (row) => row.production_total),
    sum(rows, (row) => row.harvested_area_ha)
  )
}

/** Randamentul unui hibrid într-un sezon; null dacă nu s-a recoltat atunci. */
export function varietyYield(report: ReportVarietyComparison, varietyId: number, seasonId: number) {
  const row = report.rows.find(
    (item) => item.variety_id === varietyId && item.season_id === seasonId
  )
  return row ? ratio(row.production_total, row.harvested_area_ha) : null
}

/** Comparația e dreaptă doar dacă toți hibrizii au fost recoltați în aceleași sezoane. */
export function sameSeasons(summaries: VarietySummary[]) {
  const keys = summaries.map((item) => [...item.seasonIds].sort((a, b) => a - b).join(','))
  return keys.length > 0 && keys[0] !== '' && keys.every((key) => key === keys[0])
}
