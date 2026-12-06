import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { reportsExtraApi, type ReportCrops } from '../../../api/reports.api'
import { renderWithProviders, setAuth } from '../../../test/utils'
import CropsTab from '../tabs/CropsTab'

vi.mock('../../../api/reports.api')
// graficele nu se desenează în jsdom; aici contează cifrele din carduri și tabele
vi.mock('@mui/x-charts/BarChart', () => ({ BarChart: () => null }))

const cost = { consumables_cost: 40, fuel_cost: 2800, labour_cost: 500, machine_cost: 1000 }

const report = {
  season: { id: 1, name: 'Sezon 2026', start_date: '2026-01-01', end_date: null, is_active: true },
  seasons: [
    { id: 1, name: 'Sezon 2026', start_date: '2026-01-01', end_date: null, is_active: true },
  ],
  totals: {
    fields_count: 1,
    planted_area_ha: 10,
    production_total: 20,
    estimated_cost: 0,
    real_cost: 4340,
    revenue: 12000,
    profit: 7660,
    ...cost,
  },
  by_crop: [
    {
      crop_id: 1,
      crop_name: 'Grâu',
      yield_unit: 't',
      fields_count: 1,
      planted_area_ha: 10,
      production_total: 20,
      estimated_cost: 0,
      real_cost: 4340,
      cost_per_ha: 434,
      revenue: 12000,
      profit: 7660,
      ...cost,
    },
  ],
  items: [],
} as unknown as ReportCrops

describe('CropsTab – cost complet (T77)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    vi.mocked(reportsExtraApi.getCrops).mockResolvedValue(report)
  })

  it('arată costul pe hectar pe componente, venitul și profitul', async () => {
    renderWithProviders(<CropsTab filters={{} as never} />)

    expect(await screen.findByText('Cost pe hectar pe componente')).toBeInTheDocument()
    const [table] = screen.getAllByRole('table')
    for (const header of [
      'Consumabile / ha',
      'Motorină / ha',
      'Manoperă / ha',
      'Utilaje / ha',
      'Venit',
      'Profit',
    ]) {
      expect(within(table).getByRole('columnheader', { name: header })).toBeInTheDocument()
    }
    const row = within(table).getByRole('row', { name: /Grâu/ })
    expect(within(row).getByText('280')).toBeInTheDocument() // motorină 2.800 / 10 ha
    expect(within(row).getByText('7.660')).toBeInTheDocument()
  })
})
