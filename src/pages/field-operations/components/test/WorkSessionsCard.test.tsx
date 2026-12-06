import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fieldOperationsApi, type WorkSession } from '../../../../api/fieldOperation.api'
import { renderWithProviders, setAuth } from '../../../../test/utils'
import WorkSessionsCard from '../WorkSessionsCard'

vi.mock('../../../../api/fieldOperation.api')

const day1: WorkSession = {
  id: 1,
  field_operation_id: 7,
  started_at: '2026-11-16T05:00:00Z',
  ended_at: '2026-11-16T15:00:00Z',
  hours: 10,
  progress_percent: 40,
  auto_closed: false,
  needs_review: false,
} as WorkSession

describe('WorkSessionsCard', { timeout: 20000 }, () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    vi.mocked(fieldOperationsApi.addSession).mockResolvedValue(day1)
  })

  it('managerul adaugă o zi trecută, cu progresul (T72)', async () => {
    vi.mocked(fieldOperationsApi.sessions).mockResolvedValue([day1])
    renderWithProviders(<WorkSessionsCard operationId={7} canReview canAddDay />)

    await userEvent.click(await screen.findByRole('button', { name: 'Adaugă o zi trecută' }))
    fireEvent.change(screen.getByLabelText('Început'), { target: { value: '2026-11-17T07:30' } })
    fireEvent.change(screen.getByLabelText('Sfârșit'), { target: { value: '2026-11-17T12:00' } })
    await userEvent.type(screen.getByLabelText('Gata la sfârșitul zilei (%)'), '70')
    await userEvent.click(screen.getByRole('button', { name: 'Adaugă' }))

    await waitFor(() => expect(fieldOperationsApi.addSession).toHaveBeenCalled())
    const [id, payload] = vi.mocked(fieldOperationsApi.addSession).mock.calls[0]
    expect(id).toBe(7)
    expect(payload.progress_percent).toBe(70)
    expect(new Date(payload.ended_at).getTime() - new Date(payload.started_at).getTime()).toBe(
      4.5 * 3600 * 1000
    )
  })

  it('fără zile, cardul apare doar pentru cine poate adăuga', async () => {
    vi.mocked(fieldOperationsApi.sessions).mockResolvedValue([])
    const { unmount } = renderWithProviders(<WorkSessionsCard operationId={7} canReview />)
    await waitFor(() => expect(fieldOperationsApi.sessions).toHaveBeenCalled())
    expect(screen.queryByText(/Zile de lucru/)).not.toBeInTheDocument()
    unmount()

    renderWithProviders(<WorkSessionsCard operationId={7} canReview canAddDay />)
    expect(await screen.findByText(/Nicio zi de lucru încă/)).toBeInTheDocument()
  })

  it('refuză un progres în afara intervalului', async () => {
    vi.mocked(fieldOperationsApi.sessions).mockResolvedValue([day1])
    renderWithProviders(<WorkSessionsCard operationId={7} canReview canAddDay />)
    await userEvent.click(await screen.findByRole('button', { name: 'Adaugă o zi trecută' }))
    fireEvent.change(screen.getByLabelText('Început'), { target: { value: '2026-11-17T07:30' } })
    fireEvent.change(screen.getByLabelText('Sfârșit'), { target: { value: '2026-11-17T12:00' } })
    await userEvent.type(screen.getByLabelText('Gata la sfârșitul zilei (%)'), '100')
    await userEvent.click(screen.getByRole('button', { name: 'Adaugă' }))
    expect(fieldOperationsApi.addSession).not.toHaveBeenCalled()
  })
})
