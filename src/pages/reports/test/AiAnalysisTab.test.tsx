import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { aiAnalysisApi, type AiAnalysis } from '../../../api/aiAnalysis.api'
import { cropsApi } from '../../../api/crops.api'
import { useHasPermission } from '../../../hooks/usePermissions'
import { renderWithProviders, setAuth } from '../../../test/utils'
import AiAnalysisTab from '../tabs/AiAnalysisTab'

vi.mock('../../../api/aiAnalysis.api')
vi.mock('../../../api/crops.api')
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

describe('AiAnalysisTab', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    vi.mocked(useHasPermission).mockReturnValue(true)
    vi.mocked(cropsApi.getSeasons).mockResolvedValue([season])
    vi.mocked(aiAnalysisApi.list).mockResolvedValue([analysis])
    vi.mocked(aiAnalysisApi.get).mockResolvedValue(analysis)
  })

  it('deschide cea mai recentă analiză a sezonului, cu economia și avertismentul pentru agronom', async () => {
    renderWithProviders(<AiAnalysisTab />, { route: '/reports?tab=ai' })

    expect(await screen.findByText('Motorina pe Nord depășește norma cu 20%.')).toBeInTheDocument()
    expect(aiAnalysisApi.list).toHaveBeenCalledWith(3)
    expect(aiAnalysisApi.get).toHaveBeenCalledWith(7)
    expect(screen.getByText(/Economie estimată: 5\.000 lei/)).toBeInTheDocument()
    expect(screen.getByText('De confirmat cu un agronom')).toBeInTheDocument()
    expect(screen.getByText('analiza solului')).toBeInTheDocument()
    // numele modelelor nu apar în alegere, doar nivelurile raportului
    expect(screen.getByRole('button', { name: /^Raport standard/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Raport premium/ })).toBeInTheDocument()
  })

  it('generează un raport premium după confirmarea costului', async () => {
    vi.mocked(aiAnalysisApi.create).mockResolvedValue({ ...analysis, id: 8, tier: 'premium' })
    renderWithProviders(<AiAnalysisTab />, { route: '/reports?tab=ai' })
    await screen.findByText('Motorina pe Nord depășește norma cu 20%.')

    await userEvent.click(screen.getByRole('button', { name: /^Raport premium/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Generează analiza' }))
    expect(await screen.findByText(/costă ~2–4 lei/)).toBeInTheDocument()
    expect(aiAnalysisApi.create).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Generează' }))
    await waitFor(() =>
      expect(aiAnalysisApi.create).toHaveBeenCalledWith({
        season_id: 3,
        analysis_type: 'optimizare_consumuri',
        tier: 'premium',
      })
    )
  })

  it('fără ai_analysis:write, analizele se pot citi, dar nu genera', async () => {
    vi.mocked(useHasPermission).mockImplementation(
      (permission: string) => permission !== 'ai_analysis:write'
    )
    renderWithProviders(<AiAnalysisTab />, { route: '/reports?tab=ai' })

    expect(await screen.findByText('Motorina pe Nord depășește norma cu 20%.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Generează analiza' })).not.toBeInTheDocument()
  })
})
