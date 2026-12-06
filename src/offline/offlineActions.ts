import type { QueryClient } from '@tanstack/react-query'
import { fieldOperationsApi, type FieldOperation } from '../api/fieldOperation.api'
import { isNetworkError } from '../api/network'
import { getApiErrorMessage } from '../utils/getApiErrorMessage'
import { useNotificationStore } from '../store/notification.store'
import {
  useOfflineActionsStore,
  type NewOfflineAction,
  type OfflineAction,
} from '../store/offlineActions.store'

const FIELD_OPERATIONS_KEY = ['field-operations']

/** Rezultatul unei acțiuni apăsate fără semnal: e pe telefon, se trimite la reconectare. */
export type Queued = { queued: true }

export function isQueued(value: unknown): value is Queued {
  return typeof value === 'object' && value !== null && (value as Queued).queued === true
}

/**
 * Încearcă acțiunea acum; dacă nu e semnal, o păstrează pe telefon cu ora apăsării și actualizează
 * lucrarea din cache, ca operatorul să poată continua (de exemplu „Opresc pentru azi” după „Încep”).
 */
export async function runOrQueue<T>(
  queryClient: QueryClient,
  action: NewOfflineAction,
  send: () => Promise<T>
): Promise<T | Queued> {
  try {
    return await send()
  } catch (error) {
    if (!isNetworkError(error)) throw error
    useOfflineActionsStore.getState().enqueue(action)
    patchCachedOperation(queryClient, action)
    return { queued: true }
  }
}

function patchCachedOperation(queryClient: QueryClient, action: NewOfflineAction) {
  const patch: Partial<FieldOperation> =
    action.kind === 'start'
      ? { status: 'in_progress', open_session_started_at: action.at }
      : action.kind === 'stop'
        ? { open_session_started_at: null, progress_percent: action.progress }
        : { status: 'completed', open_session_started_at: null, progress_percent: 100 }
  queryClient.setQueriesData<FieldOperation>(
    {
      queryKey: FIELD_OPERATIONS_KEY,
      predicate: (query) =>
        query.queryKey[2] === 'detail' && query.queryKey[3] === action.operationId,
    },
    (current) =>
      current
        ? { ...current, ...patch, actual_start_at: current.actual_start_at ?? action.at }
        : current
  )
}

function send(action: OfflineAction) {
  switch (action.kind) {
    case 'start':
      return fieldOperationsApi.start(action.operationId, action.at)
    case 'stop':
      return fieldOperationsApi.stop(action.operationId, action.progress, action.at)
    case 'complete':
      return fieldOperationsApi.complete(action.operationId, {
        ...action.payload,
        actual_end_at: action.at,
      })
  }
}

let flushing = false

/**
 * Trimite, în ordinea apăsării, acțiunile păstrate fără semnal. Se oprește la prima eroare de
 * rețea (semnalul a căzut din nou); o acțiune refuzată de server e scoasă din coadă, cu mesaj.
 * Întoarce câte au ajuns la server.
 */
export async function flushOfflineActions(queryClient: QueryClient): Promise<number> {
  if (flushing) return 0
  flushing = true
  let sent = 0
  const notify = useNotificationStore.getState().show
  try {
    for (const action of [...useOfflineActionsStore.getState().items]) {
      try {
        await send(action)
        sent++
      } catch (error) {
        if (isNetworkError(error)) break
        notify(
          `„${action.label}” nu a putut fi trimisă: ${getApiErrorMessage(error, 'serverul a refuzat-o')}`,
          'error'
        )
      }
      useOfflineActionsStore.getState().remove(action.id)
    }
  } finally {
    flushing = false
  }
  if (sent > 0) {
    queryClient.invalidateQueries({ queryKey: FIELD_OPERATIONS_KEY })
    queryClient.invalidateQueries({ queryKey: ['resources'] })
    queryClient.invalidateQueries({ queryKey: ['reports'] })
    if (useOfflineActionsStore.getState().items.length === 0) {
      notify(
        sent === 1
          ? 'A revenit semnalul: acțiunea salvată pe telefon a fost trimisă.'
          : `A revenit semnalul: ${sent} acțiuni salvate pe telefon au fost trimise.`,
        'success'
      )
    }
  }
  return sent
}

/** Numele acțiunii în mesaje: „Încep lucrul – Arat, Tarla Nord”. */
export function offlineLabel(
  action: string,
  operation: Pick<FieldOperation, 'operation_type_name' | 'field_name'>
) {
  return `${action} – ${operation.operation_type_name}, ${operation.field_name}`
}

export const QUEUED_MESSAGE =
  'Fără semnal: am salvat pe telefon, cu ora de acum. Se trimite singur când revine conexiunea.'
