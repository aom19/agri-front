import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { salesApi, type SalePriceHistory, type SalePriceMonth } from '../../../api/sales.api'
import { useHasPermission } from '../../../hooks/usePermissions'
import { renderWithProviders, setAuth } from '../../../test/utils'
import PurchasesSalesPage from '../PurchasesSalesPage'

vi.mock('../../../api/sales.api')
vi.mock('../../../api/profile.api')
vi.mock('../../../hooks/usePermissions', () => ({ useHasPermission: vi.fn() }))
// graficul arată doar seriile primite, ca testul să vadă prețurile pe luni
vi.mock('@mui/x-charts/LineChart', () => ({
  LineChart: ({
    series,
    children,
  }: {
    series: { label: string; data: (number | null)[] }[]
    children?: React.ReactNode
  }) => (
    <div data-testid="price-chart">
      {series
        .map((item) => `${item.label}: ${item.data.map((v) => v ?? '-').join(' ')}`)
        .join(' | ')}
      {children}
    </div>
  ),
}))
vi.mock('@mui/x-charts/ChartsReferenceLine', () => ({
  ChartsReferenceLine: ({ y }: { y: number }) => <span> · cost {Math.round(y)}</span>,
}))

const month = (year: number, value: number, values: Partial<SalePriceMonth>): SalePriceMonth => ({
  year,
  month: value,
  market_eur: null,
  market_lei: null,
  farm_eur: null,
  farm_lei: null,
  farm_quantity: 0,
  ...values,
})

const history: SalePriceHistory = {
  years: [2025, 2026],
  latest_rate: { date: '2026-12-06', eur_mdl: 20 },
  market_source: 'Comisia Europeană, România',
  market_updated_at: '2026-12-06T10:00:00Z',
  resources: [
    {
      key: 'crop-8',
      name: 'Lucernă',
      crop_id: 8,
      resource_id: 16,
      resource_name: 'Recoltă Lucernă',
      unit: 't',
      stock_quantity: 3,
      average_cost: 0,
      market_product: null,
      market_label: null,
      last_market_eur: null,
      last_market_lei: null,
      last_market_week: null,
      last_farm_lei: 1500,
      last_farm_eur: 75,
      last_farm_sale_date: '2026-06-10',
      months: [month(2026, 6, { farm_lei: 1500, farm_eur: 75, farm_quantity: 2 })],
    },
    {
      key: 'crop-1',
      name: 'Grâu',
      crop_id: 1,
      resource_id: 12,
      resource_name: 'Recoltă Grâu',
      unit: 't',
      stock_quantity: 120,
      average_cost: 2000,
      market_product: 'wheat',
      market_label: 'grâu panificabil',
      last_market_eur: 210,
      last_market_lei: 4200,
      last_market_week: '2026-11-29',
      last_farm_lei: 3610,
      last_farm_eur: 180.5,
      last_farm_sale_date: '2026-11-26',
      months: [
        month(2025, 11, { market_eur: 190, market_lei: 3700 }),
        month(2026, 10, { market_eur: 200, market_lei: 4000 }),
        month(2026, 11, {
          market_eur: 210,
          market_lei: 4200,
          farm_lei: 3610,
          farm_eur: 180.5,
          farm_quantity: 10,
        }),
      ],
    },
    // în catalog, fără resursă de recoltă: doar prețul pieței
    {
      key: 'crop-6',
      name: 'Soia',
      crop_id: 6,
      resource_id: null,
      resource_name: null,
      unit: 't',
      stock_quantity: 0,
      average_cost: 0,
      market_product: 'soy',
      market_label: 'soia',
      last_market_eur: 400,
      last_market_lei: 8000,
      last_market_week: '2026-11-15',
      last_farm_lei: null,
      last_farm_eur: null,
      last_farm_sale_date: null,
      months: [month(2026, 11, { market_eur: 400, market_lei: 8000 })],
    },
  ],
}

const route = '/purchases-sales?tab=suggestions'

// T82: prețul pieței (euro sau lei) și vânzările fermei, pe anul curent sau anul trecut.
describe('Sugestii vânzări: prețuri', { timeout: 20000 }, () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    vi.mocked(useHasPermission).mockReturnValue(true)
    vi.mocked(salesApi.getPriceHistory).mockResolvedValue(history)
  })

  it('arată lista de produse și graficul celui ales, în lei sau euro, pe anul ales', async () => {
    const user = userEvent.setup()
    renderWithProviders(<PurchasesSalesPage />, { route })

    const list = await screen.findByRole('list', { name: 'Produse de vânzare' })
    // în listă, ultimul preț: al pieței pentru grâu, al vânzării pentru lucernă
    expect(within(list).getByText('4.200 lei/t')).toBeInTheDocument()
    expect(within(list).getByText('1.500 lei/t')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Sugestii vânzări' })).toHaveAttribute(
      'aria-selected',
      'true'
    )

    // implicit grâul, primul cu preț de piață
    const card = screen.getByRole('region', { name: 'Grâu' })
    const chart = within(card).getByTestId('price-chart')
    expect(chart).toHaveTextContent(
      'Piața (grâu panificabil): - - - - - - - - - 4000 4200 - | Vânzările tale: - - - - - - - - - - 3610 -'
    )
    expect(chart).toHaveTextContent('cost 2000')
    expect(within(card).getByText('Piața acum').nextSibling).toHaveTextContent('4.200 lei/t')
    expect(within(card).getByText('≈ 504.000 lei la prețul pieței')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Euro' }))
    expect(within(card).getByTestId('price-chart')).toHaveTextContent(
      'Piața (grâu panificabil): - - - - - - - - - 200 210 - | Vânzările tale: - - - - - - - - - - 180.5 -'
    )
    // costul mediu, ținut în lei, la ultimul curs BNM
    expect(within(card).getByTestId('price-chart')).toHaveTextContent('cost 100')
    expect(within(list).getByText('210 €/t')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Anul trecut (2025)' }))
    expect(within(card).getByTestId('price-chart')).toHaveTextContent(
      'Piața (grâu panificabil): - - - - - - - - - - 190 -'
    )
    expect(within(card).getByTestId('price-chart')).not.toHaveTextContent('Vânzările tale')
    expect(screen.getByText(/1 € = 20 lei \(BNM, 06\.12\.2026\)/)).toBeInTheDocument()

    // soia, fără resursă de recoltă: doar piața, fără stoc și vânzări (anul curent, în euro)
    await user.click(screen.getByRole('button', { name: 'Anul curent (2026)' }))
    expect(within(list).getByText('Fără resursă de recoltă')).toBeInTheDocument()
    await user.click(within(list).getByText('Soia'))
    const soy = screen.getByRole('region', { name: 'Soia' })
    expect(within(soy).getByText(/nu are încă o resursă de recoltă/)).toBeInTheDocument()
    expect(within(soy).queryByText('În stoc')).not.toBeInTheDocument()
    expect(within(soy).getByTestId('price-chart')).toHaveTextContent(
      'Piața (soia): - - - - - - - - - - 400 -'
    )

    // lucerna: fără preț de piață, doar vânzările
    await user.click(within(list).getByText('Lucernă'))
    expect(screen.getByRole('region', { name: 'Lucernă' })).toBeInTheDocument()
    expect(screen.getByText(/nu există un preț public de piață/)).toBeInTheDocument()
    expect(screen.getByTestId('price-chart')).toHaveTextContent(
      'Vânzările tale: - - - - - 75 - - - - - -'
    )
  })

  it('anunță când prețurile pieței nu au fost încă preluate', async () => {
    vi.mocked(salesApi.getPriceHistory).mockResolvedValue({
      ...history,
      market_updated_at: null,
      latest_rate: null,
    })
    renderWithProviders(<PurchasesSalesPage />, { route })
    expect(await screen.findByText(/nu au fost încă preluate/)).toBeInTheDocument()
  })

  it('fără culturi în catalog arată ce trebuie făcut', async () => {
    vi.mocked(salesApi.getPriceHistory).mockResolvedValue({ ...history, resources: [] })
    renderWithProviders(<PurchasesSalesPage />, { route })
    expect(await screen.findByText(/Catalogul de culturi e gol/)).toBeInTheDocument()
  })
})
