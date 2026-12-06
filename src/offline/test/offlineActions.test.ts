import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient } from '@tanstack/react-query'
import { AxiosError, type AxiosResponse } from 'axios'
import { fieldOperationsApi, type FieldOperation } from '../../api/fieldOperation.api'
import { useOfflineActionsStore } from '../../store/offlineActions.store'
import { useNotificationStore } from '../../store/notification.store'
import { flushOfflineActions, isQueued, runOrQueue } from '../offlineActions'

vi.mock('../../api/fieldOperation.api')

const offline = () => new AxiosError('Network Error', 'ERR_NETWORK')
const refused = (message: string) =>
  new AxiosError('Bad Request', '400', undefined, null, {
    status: 400,
    data: { error: message },
  } as AxiosResponse)

const operation = { id: 7, status: 'planned', progress_percent: 0 } as FieldOperation

// T71: fără semnal, „Încep”, „Opresc pentru azi” și „Am terminat” rămân pe telefon cu ora apăsării
// și se trimit, în ordine, când revine conexiunea.
describe('acțiunile păstrate fără semnal', () => {
  let queryClient: QueryClient
  beforeEach(() => {
    vi.clearAllMocks()
    useOfflineActionsStore.setState({ items: [] })
    useNotificationStore.getState().close()
    queryClient = new QueryClient()
    queryClient.setQueryData(['field-operations', 'token', 'detail', 7], operation)
  })

  it('o pornire fără semnal se păstrează și lucrarea apare în lucru pe telefon', async () => {
    const result = await runOrQueue(
      queryClient,
      { kind: 'start', operationId: 7, at: '2026-12-06T05:10:00.000Z', label: 'Încep lucrul' },
      () => Promise.reject(offline())
    )
    expect(isQueued(result)).toBe(true)
    expect(useOfflineActionsStore.getState().items).toMatchObject([
      { kind: 'start', operationId: 7 },
    ])
    expect(queryClient.getQueryData(['field-operations', 'token', 'detail', 7])).toMatchObject({
      status: 'in_progress',
      open_session_started_at: '2026-12-06T05:10:00.000Z',
    })

    // o eroare a serverului nu se păstrează: operatorul o vede imediat
    await expect(
      runOrQueue(
        queryClient,
        { kind: 'stop', operationId: 7, progress: 40, at: 'x', label: 'Opresc' },
        () => Promise.reject(refused('Progresul nu poate scădea'))
      )
    ).rejects.toBeInstanceOf(AxiosError)
    expect(useOfflineActionsStore.getState().items).toHaveLength(1)
  })

  it('la reconectare trimite acțiunile în ordine, cu ora apăsării', async () => {
    const { enqueue } = useOfflineActionsStore.getState()
    enqueue({ kind: 'start', operationId: 7, at: '2026-12-06T05:10:00.000Z', label: 'Încep' })
    enqueue({
      kind: 'stop',
      operationId: 7,
      progress: 60,
      at: '2026-12-06T14:30:00.000Z',
      label: 'Opresc',
    })
    enqueue({
      kind: 'complete',
      operationId: 8,
      payload: { notes: 'gata' },
      at: '2026-12-06T15:00:00.000Z',
      label: 'Am terminat',
    })
    vi.mocked(fieldOperationsApi.start).mockResolvedValue(operation)
    vi.mocked(fieldOperationsApi.stop).mockResolvedValue(operation)
    vi.mocked(fieldOperationsApi.complete).mockRejectedValueOnce(offline())

    // semnalul cade din nou înainte de ultima: rămâne în coadă
    expect(await flushOfflineActions(queryClient)).toBe(2)
    expect(fieldOperationsApi.start).toHaveBeenCalledWith(7, '2026-12-06T05:10:00.000Z')
    expect(fieldOperationsApi.stop).toHaveBeenCalledWith(7, 60, '2026-12-06T14:30:00.000Z')
    expect(useOfflineActionsStore.getState().items).toMatchObject([{ kind: 'complete' }])

    // serverul o refuză: iese din coadă, cu mesaj
    vi.mocked(fieldOperationsApi.complete).mockRejectedValueOnce(
      refused('Lucrarea e deja finalizată')
    )
    expect(await flushOfflineActions(queryClient)).toBe(0)
    expect(fieldOperationsApi.complete).toHaveBeenLastCalledWith(8, {
      notes: 'gata',
      actual_end_at: '2026-12-06T15:00:00.000Z',
    })
    expect(useOfflineActionsStore.getState().items).toHaveLength(0)
    expect(useNotificationStore.getState()).toMatchObject({ open: true, severity: 'error' })
  })
})
