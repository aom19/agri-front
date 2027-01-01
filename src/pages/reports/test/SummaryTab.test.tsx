import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { reportsApi, type ReportSummary } from '../../../api/reports.api'
import { renderWithProviders, setAuth } from '../../../test/utils'
import SummaryTab from '../tabs/SummaryTab'

vi.mock('../../../api/reports.api')

const metrics = new Proxy({ estimated_cost: 1000, real_cost: 1160 } as Record<string, number>, {
  get: (target, key) => target[key as string] ?? 0,
})
const summary = {
  period: { previous_from: '2026-01-01', previous_to: '2026-01-31' },
  current: metrics,
  previous: metrics,
  inventory: new Proxy({}, { get: () => 0 }),
} as unknown as ReportSummary

// T146: costul complet (cu manoperă și utilaje) nu se compară cu estimatul, care are doar resursele.
describe('SummaryTab – costuri', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    vi.mocked(reportsApi.getSummary).mockResolvedValue(summary)
    vi.mocked(reportsApi.getOperations).mockResolvedValue({
      timeline: [],
      by_status: [],
      by_type: [],
    } as never)
  })

  it('numește costul complet după ce conține, fără procent din estimat', async () => {
    renderWithProviders(<SummaryTab filters={{} as never} />)

    const card = await screen.findByRole('article', { name: /Cost real complet/ })
    expect(within(card).getByText('consumabile, motorină, manoperă, utilaje')).toBeInTheDocument()
    expect(screen.getByRole('article', { name: /Cost estimat resurse/ })).toBeInTheDocument()
    expect(screen.queryByText(/din costul estimat|116/)).not.toBeInTheDocument()
  })
})
