import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  fieldOperationsApi,
  type FieldOperationPayload,
  type FieldOperationBatchPayload,
  type FieldOperationsFilter,
  type FieldOperationsPageFilter,
  type FieldOperationCompletionPayload,
  type FieldOperationConflictParams,
  type FieldOperationSchedulePayload,
  type WorkCheckParams,
} from '../api/fieldOperation.api'
import { useAuthStore } from '../store/auth.store'
import { isQueued, runOrQueue } from '../offline/offlineActions'

export const FIELD_OPERATIONS_KEY = ['field-operations']

export function useFieldOperations(filter?: FieldOperationsFilter) {
  const initialized = useAuthStore((s) => s.initialized)
  const accessToken = useAuthStore((s) => s.accessToken)

  return useQuery({
    queryKey: [...FIELD_OPERATIONS_KEY, accessToken, filter ?? {}],
    queryFn: () => fieldOperationsApi.getAll(filter),
    enabled: initialized && !!accessToken,
    staleTime: 60 * 1000,
    gcTime: 5 * 60 * 1000,
  })
}

/** Numărul lucrărilor pe status pentru filtrele listei (tab-urile de status). */
export function useFieldOperationStatusCounts(
  filter: Omit<FieldOperationsPageFilter, 'status' | 'sort'>,
  enabled = true
) {
  const initialized = useAuthStore((s) => s.initialized)
  const accessToken = useAuthStore((s) => s.accessToken)

  return useQuery({
    queryKey: [...FIELD_OPERATIONS_KEY, 'status-counts', accessToken, filter],
    queryFn: () => fieldOperationsApi.getStatusCounts(filter),
    enabled: enabled && initialized && !!accessToken,
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
  })
}

export function useFieldOperation(id: number | null) {
  const initialized = useAuthStore((s) => s.initialized)
  const accessToken = useAuthStore((s) => s.accessToken)

  return useQuery({
    queryKey: [...FIELD_OPERATIONS_KEY, accessToken, 'detail', id],
    queryFn: () => fieldOperationsApi.getById(id!),
    enabled: initialized && !!accessToken && id != null,
    staleTime: 60 * 1000,
    gcTime: 5 * 60 * 1000,
  })
}

/** Suprapunerile lucrării din formular cu alte lucrări (null = nimic de verificat). */
export function useFieldOperationConflicts(params: FieldOperationConflictParams | null) {
  const initialized = useAuthStore((s) => s.initialized)
  const accessToken = useAuthStore((s) => s.accessToken)

  return useQuery({
    queryKey: [...FIELD_OPERATIONS_KEY, accessToken, 'conflicts', params],
    queryFn: () => fieldOperationsApi.getConflicts(params!),
    enabled: initialized && !!accessToken && params != null,
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
  })
}

/** Avertismentele lucrării din formular (cultură nesemănată, semănat de două ori); null = nimic de verificat. */
export function useWorkChecks(params: WorkCheckParams | null) {
  const initialized = useAuthStore((s) => s.initialized)
  const accessToken = useAuthStore((s) => s.accessToken)

  return useQuery({
    queryKey: [...FIELD_OPERATIONS_KEY, accessToken, 'checks', params],
    queryFn: () => fieldOperationsApi.getChecks(params!),
    enabled: initialized && !!accessToken && params != null,
    staleTime: 30 * 1000,
  })
}

/** Avertismentele unei lucrări care urmează să pornească. */
export function useStartChecks(id: number | null) {
  const initialized = useAuthStore((s) => s.initialized)
  const accessToken = useAuthStore((s) => s.accessToken)

  return useQuery({
    queryKey: [...FIELD_OPERATIONS_KEY, accessToken, 'start-checks', id],
    queryFn: () => fieldOperationsApi.getStartChecks(id!),
    enabled: initialized && !!accessToken && id != null,
    staleTime: 30 * 1000,
  })
}

/** Consumul estimat la finalizare pentru suprafața dată (sau cea planificată, dacă e null). */
export function useConsumptionEstimate(id: number | null, areaHa: number | null) {
  const initialized = useAuthStore((s) => s.initialized)
  const accessToken = useAuthStore((s) => s.accessToken)

  return useQuery({
    queryKey: [...FIELD_OPERATIONS_KEY, accessToken, 'consumption-estimate', id, areaHa],
    queryFn: () => fieldOperationsApi.getConsumptionEstimate(id!, areaHa),
    enabled: initialized && !!accessToken && id != null,
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
  })
}

export function useCreateFieldOperation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: FieldOperationPayload) => fieldOperationsApi.create(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: FIELD_OPERATIONS_KEY }),
  })
}

export function useCreateFieldOperationBatch() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: FieldOperationBatchPayload) => fieldOperationsApi.createBatch(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: FIELD_OPERATIONS_KEY }),
  })
}

export function useUpdateFieldOperation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: FieldOperationPayload }) =>
      fieldOperationsApi.update(id, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: FIELD_OPERATIONS_KEY }),
  })
}

/**
 * „Încep lucrul”. Fără semnal, pornirea rămâne pe telefon și se trimite la reconectare cu ora
 * apăsării (T71); rezultatul e atunci `{ queued: true }`.
 */
export function useStartFieldOperation() {
  const queryClient = useQueryClient()
  return useMutation({
    // „always”: cu browserul offline, mutația rulează totuși și ajunge în coada de pe telefon
    networkMode: 'always',
    mutationFn: ({ id, label }: { id: number; label: string }) =>
      runOrQueue(
        queryClient,
        { kind: 'start', operationId: id, at: new Date().toISOString(), label },
        () => fieldOperationsApi.start(id)
      ),
    onSuccess: (result) => {
      if (!isQueued(result)) queryClient.invalidateQueries({ queryKey: FIELD_OPERATIONS_KEY })
    },
  })
}

/** „Opresc pentru azi” (T60): lucrarea rămâne în lucru, cu progresul ales. */
export function useStopFieldOperation() {
  const queryClient = useQueryClient()
  return useMutation({
    networkMode: 'always',
    mutationFn: ({ id, progress, label }: { id: number; progress: number; label: string }) =>
      runOrQueue(
        queryClient,
        { kind: 'stop', operationId: id, progress, at: new Date().toISOString(), label },
        () => fieldOperationsApi.stop(id, progress)
      ),
    onSuccess: (result) => {
      if (!isQueued(result)) queryClient.invalidateQueries({ queryKey: FIELD_OPERATIONS_KEY })
    },
  })
}

/** Zilele de lucru ale lucrării; cheia e sub FIELD_OPERATIONS_KEY, ca start/stop să le reîncarce. */
export function useWorkSessions(id: number | null | undefined) {
  return useQuery({
    queryKey: [...FIELD_OPERATIONS_KEY, 'sessions', id],
    queryFn: () => fieldOperationsApi.sessions(id as number),
    enabled: id != null,
  })
}

export function useReviewWorkSession() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      sessionId,
      startedAt,
      endedAt,
    }: {
      id: number
      sessionId: number
      startedAt: string
      endedAt: string
    }) =>
      fieldOperationsApi.reviewSession(id, sessionId, {
        started_at: startedAt,
        ended_at: endedAt,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: FIELD_OPERATIONS_KEY }),
  })
}

export function useAddWorkSession() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      startedAt,
      endedAt,
      progressPercent,
    }: {
      id: number
      startedAt: string
      endedAt: string
      progressPercent: number | null
    }) =>
      fieldOperationsApi.addSession(id, {
        started_at: startedAt,
        ended_at: endedAt,
        progress_percent: progressPercent,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: FIELD_OPERATIONS_KEY }),
  })
}

export function useDeleteFieldOperation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => fieldOperationsApi.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: FIELD_OPERATIONS_KEY }),
  })
}

export function useCompleteFieldOperation() {
  const queryClient = useQueryClient()

  return useMutation({
    networkMode: 'always',
    mutationFn: ({
      id,
      payload,
      label,
    }: {
      id: number
      payload: FieldOperationCompletionPayload
      label: string
    }) =>
      runOrQueue(
        queryClient,
        { kind: 'complete', operationId: id, payload, at: new Date().toISOString(), label },
        () => fieldOperationsApi.complete(id, payload)
      ),
    onSuccess: (result) => {
      if (isQueued(result)) return
      queryClient.invalidateQueries({ queryKey: FIELD_OPERATIONS_KEY })
      // semănatul trece hibridul și data pe cultura terenului
      queryClient.invalidateQueries({ queryKey: ['field-crops'] })
      queryClient.invalidateQueries({ queryKey: ['map'] })
      queryClient.invalidateQueries({ queryKey: ['resources'] })
      queryClient.invalidateQueries({ queryKey: ['stock-movements'] })
      queryClient.invalidateQueries({ queryKey: ['reports'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-cards'] })
    },
  })
}

/** Mută o lucrare planificată pe altă zi din calendar (T78). */
export function useRescheduleFieldOperation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: FieldOperationSchedulePayload }) =>
      fieldOperationsApi.reschedule(id, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: FIELD_OPERATIONS_KEY }),
  })
}
