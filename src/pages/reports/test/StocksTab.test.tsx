import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { reportsApi, type ReportStocks } from '../../../api/reports.api'
import { renderWithProviders, setAuth } from '../../../test/utils'
import StocksTab from '../tabs/StocksTab'

vi.mock('../../../api/reports.api')
// graficele nu se desenează în jsdom; aici contează cifrele din carduri și tabele
vi.mock('@mui/x-charts/BarChart', () => ({ BarChart: () => null }))
vi.mock('@mui/x-charts/PieChart', () => ({ PieChart: () => null }))

const fuel = {
  resource_id: 1,
  resource_name: 'Motorină',
  category: 'fuel',
  unit: 'L',
  stock_quantity: 500,
}

const report = {
  real_consumption: [{ ...fuel, quantity: 102, cost: 1020 }],
  real_consumption_cost: 1020,
  movement_totals: { in_count: 1, in_value: 100, out_count: 424, out_value: 9000 },
  total_stocks: 1,
  low_stocks: 0,
  total_value: 5000,
  value_by_category: [],
  items: [],
  estimated_consumption: [{ ...fuel, quantity: 100, cost: 1000 }],
} as unknown as ReportStocks

describe('StocksTab – consum real (T129)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    vi.mocked(reportsApi.getStocks).mockResolvedValue(report)
  })

  it('spune că în consum intră lucrările și alimentările, nu toate ieșirile', async () => {
    renderWithProviders(<StocksTab filters={{} as never} />)

    expect(await screen.findByText('102% din estimat · lucrări și alimentări')).toBeInTheDocument()
    expect(screen.queryByText(/424/)).not.toBeInTheDocument()
  })

  it('cu un filtru activ spune că e motorina lucrărilor filtrate (T145)', async () => {
    renderWithProviders(<StocksTab filters={{ machine_id: 3 } as never} />)

    expect(
      await screen.findByText('102% din estimat · lucrările filtrate, cu motorina lor')
    ).toBeInTheDocument()
  })
})
