import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { aiAnalysisApi, type AiAnalysis } from '../../../api/aiAnalysis.api'
import { cropsApi } from '../../../api/crops.api'
import { useHasPermission } from '../../../hooks/usePermissions'
import { useAuthStore } from '../../../store/auth.store'
import { useNotificationStore } from '../../../store/notification.store'
import { createTestQueryClient, renderWithProviders, setAuth } from '../../../test/utils'
import AiAnalysisTab from '../tabs/AiAnalysisTab'

vi.mock('../../../api/aiAnalysis.api')
vi.mock('../../../api/crops.api')
vi.mock('../../../api/profile.api')
vi.mock('../../../hooks/usePermissions', () => ({ useHasPermission: vi.fn() }))

const season = {
  id: 3,
  name: 'Sezon 2026',
  start_date: '2026-01-01',
  end_date: null,
  is_active: true,
  notes: '',
  created_at: '',
  updated_at: '',
}

const analysis: AiAnalysis = {
  id: 7,
  season_id: 3,
  season_name: 'Sezon 2026',
  analysis_type: 'optimizare_consumuri',
  tier: 'standard',
  model: 'claude-sonnet-5-5',
  input_data: { season: 'Sezon 2026' },
  result: {
    summary: 'Motorina pe Nord depășește norma cu 20%.',
    recommendations: [
      {
        priority: 1,
        category: 'motorina',
        parcel: 'Nord',
        work_type: 'Pregătire sol',
        finding: '120 L/ha față de norma de 100 L/ha.',
        possible_causes: ['tractor din 2016, 8125 ore'],
        action: 'Verifică reglajul plugului și starea tractorului.',
        estimated_savings_lei: 5000,
        needs_agronomist: false,
      },
      {
        priority: 2,
        category: 'pesticid',
        parcel: 'Sud',
        work_type: null,
        finding: 'Doză peste media fermei.',
        possible_causes: [],
        action: 'Revizuiește doza.',
        estimated_savings_lei: null,
        needs_agronomist: true,
      },
    ],
    anomalies: [],
    data_gaps: ['analiza solului'],
  },
  input_tokens: 10000,
  output_tokens: 5000,
  cache_read_tokens: 0,
  cache_write_tokens: 0,
  cost_usd: 0.07,
  duration_ms: 42000,
  created_by_name: 'Ana',
  created_at: '2026-12-03T10:00:00Z',
}

const asManager = () =>
  useAuthStore.setState({ user: { id: 2, email: 'manager@x.ro', role: 'manager' } as never })

// T65: analiza pe toată lățimea, formularul într-o fereastră, detaliile tehnice doar pentru admin.
describe('AiAnalysisTab', { timeout: 20000 }, () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    vi.mocked(useHasPermission).mockReturnValue(true)
    vi.mocked(cropsApi.getSeasons).mockResolvedValue([season])
    vi.mocked(aiAnalysisApi.list).mockResolvedValue([analysis])
    vi.mocked(aiAnalysisApi.get).mockResolvedValue(analysis)
  })

  it('deschide cea mai recentă analiză, cu cifrele mari sus și fără termeni tehnici', async () => {
    asManager()
    renderWithProviders(<AiAnalysisTab />, { route: '/reports?tab=ai' })

    expect(await screen.findByText('Motorina pe Nord depășește norma cu 20%.')).toBeInTheDocument()
    expect(aiAnalysisApi.list).toHaveBeenCalledWith(3)
    expect(aiAnalysisApi.get).toHaveBeenCalledWith(7)
    expect(screen.getByRole('combobox', { name: /Analiza \(1 salvate\)/ })).toHaveTextContent(
      /Analiza din 03\.12\.2026.*Optimizarea consumurilor/
    )
    expect(screen.getByText('Economie estimată').nextSibling).toHaveTextContent('5.000 lei')
    expect(screen.getByText('1 de confirmat cu un agronom')).toBeInTheDocument()
    expect(screen.getByText('De confirmat cu un agronom')).toBeInTheDocument()
    expect(screen.getByText('analiza solului')).toBeInTheDocument()
    // costul, tokenii, modelul și datele trimise: doar pentru admin
    expect(screen.queryByText(/tokeni/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/claude/)).not.toBeInTheDocument()
    expect(screen.queryByText('Detalii tehnice (admin)')).not.toBeInTheDocument()
  })

  it('adminul vede detaliile tehnice, cu costul în lei', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AiAnalysisTab />, { route: '/reports?tab=ai' })
    await user.click(await screen.findByText('Detalii tehnice (admin)'))
    expect(screen.getByText(/≈ 0,32 lei/)).toBeInTheDocument()
    expect(screen.getByText('claude-sonnet-5-5')).toBeInTheDocument()
    expect(screen.getByText('Datele trimise modelului')).toBeInTheDocument()
  })

  it('filtrează recomandările pe categorie', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AiAnalysisTab />, { route: '/reports?tab=ai' })
    await screen.findByText('Motorina pe Nord depășește norma cu 20%.')
    expect(screen.getAllByRole('article')).toHaveLength(2)

    await user.click(screen.getByText('Pesticide (1)'))
    const shown = screen.getAllByRole('article')
    expect(shown).toHaveLength(1)
    expect(within(shown[0]).getByText('Revizuiește doza.')).toBeInTheDocument()
  })

  it('generează un raport premium din „Analiză nouă”, cu costul pe buton', async () => {
    const user = userEvent.setup()
    const created = { ...analysis, id: 8, tier: 'premium' as const }
    vi.mocked(aiAnalysisApi.create).mockImplementation(async () => {
      vi.mocked(aiAnalysisApi.list).mockResolvedValue([created, analysis])
      return created
    })
    vi.mocked(aiAnalysisApi.get).mockImplementation(async (id) => (id === 8 ? created : analysis))
    renderWithProviders(<AiAnalysisTab />, { route: '/reports?tab=ai' })
    await screen.findByText('Motorina pe Nord depășește norma cu 20%.')

    await user.click(screen.getByRole('button', { name: 'Analiză nouă' }))
    const dialog = screen.getByRole('dialog', { name: 'Analiză nouă' })
    await user.click(within(dialog).getByRole('button', { name: /^Raport premium/ }))
    await user.click(within(dialog).getByRole('button', { name: 'Generează · ~2–4 lei' }))

    await waitFor(() =>
      expect(aiAnalysisApi.create).toHaveBeenCalledWith({
        season_id: 3,
        analysis_type: 'optimizare_consumuri',
        tier: 'premium',
      })
    )
    // analiza nouă se deschide singură și apare prima în selector
    expect(await screen.findByText('Raport premium')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: /Analiza \(2 salvate\)/ })).toHaveTextContent(
      /\(premium\)/
    )
    expect(useNotificationStore.getState().message).toMatch(/Analiza AI e gata/)
  })

  it('generarea în curs se vede și după ce tabul se închide și se redeschide', async () => {
    const user = userEvent.setup()
    vi.mocked(aiAnalysisApi.create).mockReturnValue(new Promise(() => {}))
    const queryClient = createTestQueryClient()
    const first = renderWithProviders(<AiAnalysisTab />, { route: '/reports?tab=ai', queryClient })
    await screen.findByText('Motorina pe Nord depășește norma cu 20%.')
    await user.click(screen.getByRole('button', { name: 'Analiză nouă' }))
    await user.click(screen.getByRole('button', { name: 'Generează · ~1–2 lei' }))

    expect(await screen.findByRole('region', { name: 'Analiza se generează' })).toBeInTheDocument()
    expect(screen.getByText('Citesc datele sezonului…')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Analiză nouă' })).toBeDisabled()

    first.unmount()
    renderWithProviders(<AiAnalysisTab />, { route: '/reports?tab=ai', queryClient })
    expect(await screen.findByRole('region', { name: 'Analiza se generează' })).toBeInTheDocument()
  })

  it('fără analize, explică ce face și oferă „Analiză nouă”', async () => {
    vi.mocked(aiAnalysisApi.list).mockResolvedValue([])
    renderWithProviders(<AiAnalysisTab />, { route: '/reports?tab=ai' })
    expect(await screen.findByText('Nicio analiză AI pentru Sezon 2026')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Analiză nouă' })).toHaveLength(2)
  })

  it('fără ai_analysis:write, analizele se pot citi, dar nu genera', async () => {
    vi.mocked(useHasPermission).mockImplementation(
      (permission: string) => permission !== 'ai_analysis:write'
    )
    renderWithProviders(<AiAnalysisTab />, { route: '/reports?tab=ai' })

    expect(await screen.findByText('Motorina pe Nord depășește norma cu 20%.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Analiză nouă' })).not.toBeInTheDocument()
  })
})
