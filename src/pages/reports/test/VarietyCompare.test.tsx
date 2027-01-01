import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  reportsExtraApi,
  type ReportVarietyComparison,
  type ReportVarietySeasonStat,
} from '../../../api/reports.api'
import { renderWithProviders, setAuth } from '../../../test/utils'
import VarietyCompare from '../tabs/VarietyCompare'

vi.mock('../../../api/reports.api')
// graficele nu se desenează în jsdom; aici contează alegerea hibrizilor și cifrele din tabel
vi.mock('@mui/x-charts/BarChart', () => ({ BarChart: () => null }))

/** 10 ha recoltate; venitul e 2.000 lei pe tonă. */
function row(
  season: number,
  id: number | null,
  name: string,
  production: number,
  cost: number
): ReportVarietySeasonStat {
  return {
    season_id: season,
    variety_id: id,
    variety_name: name,
    variety_kind: 'variety',
    fields_count: 1,
    planted_area_ha: 10,
    compromised_fields: 0,
    harvested_area_ha: production > 0 ? 10 : 0,
    production_total: production,
    real_cost: cost,
    consumables_cost: cost,
    fuel_cost: 0,
    labour_cost: 0,
    machine_cost: 0,
    revenue: production > 0 ? production * 2000 : null,
  }
}

// Vechi: doar în anul secetos; Glosa în toți; Miranda din al doilea; 2026/2027 e încă în câmp
const report: ReportVarietyComparison = {
  crops: [{ crop_id: 1, crop_name: 'Grâu', yield_unit: 't', varieties_count: 3 }],
  crop: { crop_id: 1, crop_name: 'Grâu', yield_unit: 't', varieties_count: 3 },
  seasons: [
    { id: 1, name: 'Sezon 2023/2024', start_date: '2023-08-01' },
    { id: 2, name: 'Sezon 2024/2025', start_date: '2024-08-01' },
    { id: 3, name: 'Sezon 2026/2027', start_date: '2026-08-01' },
  ],
  rows: [
    row(1, 1, 'Glosa', 20, 50000),
    row(1, 3, 'Vechi', 30, 50000),
    row(2, 1, 'Glosa', 40, 50000),
    row(2, 2, 'Miranda', 50, 100000),
    row(3, 1, 'Glosa', 0, 0),
    row(3, 2, 'Miranda', 0, 0),
  ],
}

const cells = (name: RegExp) =>
  within(screen.getByRole('row', { name }))
    .getAllByRole('cell')
    .slice(1)
    .map((cell) => cell.textContent)

describe('VarietyCompare – hibrizii unei culturi (T149)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    vi.mocked(reportsExtraApi.compareVarieties).mockResolvedValue(report)
  })

  it('compară întâi hibrizii din ultima recoltă, doar pe sezoanele lor comune', async () => {
    renderWithProviders(<VarietyCompare />)

    expect(await screen.findByRole('columnheader', { name: 'Glosa' })).toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'Vechi' })).not.toBeInTheDocument()
    expect(cells(/Sezoane recoltate/)).toEqual(['24/25', '24/25'])
    expect(cells(/Randament mediu/)).toEqual(['4 t/ha', 'Cel mai bun5 t/ha'])
    // media sezonului e 4,5 t/ha
    expect(cells(/Față de media culturii/)).toEqual(['-11,1%', 'Cel mai bun+11,1%'])
    expect(cells(/Cost pe tonă/)).toEqual(['Cel mai bun1.250 lei/t', '2.000 lei/t'])
    expect(cells(/Profit pe hectar/)).toEqual(['Cel mai bun3.000 lei/ha', '0 lei/ha'])
    expect(
      screen.getByRole('article', { name: 'Cel mai mare randament: Miranda' })
    ).toBeInTheDocument()
  })

  it('avertizează la ani diferiți și atunci compară doar față de media culturii', async () => {
    renderWithProviders(<VarietyCompare />)

    await userEvent.click(await screen.findByRole('button', { name: 'Vechi' }))

    expect(await screen.findByText(/nu au fost recoltați în aceleași sezoane/)).toBeInTheDocument()
    // Glosa 60 t pe 20 ha; cei trei n-au niciun sezon comun, deci intră toate
    expect(cells(/Randament mediu/)).toEqual(['3 t/ha', '5 t/ha', '3 t/ha'])
    expect(cells(/Față de media culturii/)).toEqual(['-14,3%', '+11,1%', 'Cel mai bun+20%'])
    expect(screen.getAllByRole('article')).toHaveLength(1)

    await userEvent.click(screen.getByRole('button', { name: 'Vechi' }))
    await userEvent.click(screen.getByRole('button', { name: 'Glosa' }))
    expect(await screen.findByText('Alege cel puțin doi hibrizi de comparat.')).toBeInTheDocument()
  })
})
