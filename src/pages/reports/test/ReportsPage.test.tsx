import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders, setAuth } from '../../../test/utils'
import ReportsPage from '../ReportsPage'

vi.mock('../../../api/reports.api')
// tab-urile și filtrele au interogările lor; aici verificăm doar antetul paginii
vi.mock('../tabs/SummaryTab', () => ({ default: () => null }))
vi.mock('../components/ReportFilters', () => ({ default: () => null }))

// T44: trimiterea pe e-mail e ascunsă din pagină; ruta din API rămâne, ca să poată fi readusă.
describe('ReportsPage – antet', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
  })

  it('are doar „Comparație” și „Export PDF”, fără trimitere pe e-mail', () => {
    renderWithProviders(<ReportsPage />, { route: '/reports?from=2026-03-01&to=2026-03-14' })

    expect(screen.getByRole('button', { name: 'Comparație' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Export PDF' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /e-mail/i })).not.toBeInTheDocument()
  })
})
