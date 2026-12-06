import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { aiAnalysisApi, type CreateAiAnalysisPayload } from '../api/aiAnalysis.api'
import { useAuthStore } from '../store/auth.store'
import { useNotificationStore } from '../store/notification.store'
import { getApiErrorMessage } from '../utils/getApiErrorMessage'

export const AI_ANALYSES_KEY = ['ai-analyses']
/** Generarea în curs se vede din orice componentă (useMutationState), nu doar din cea care a pornit-o. */
export const CREATE_AI_ANALYSIS_KEY = [...AI_ANALYSES_KEY, 'create']

function useAuthReady() {
  const initialized = useAuthStore((state) => state.initialized)
  const accessToken = useAuthStore((state) => state.accessToken)
  return initialized && !!accessToken
}

export function useAiAnalyses(seasonId: number | undefined) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: [...AI_ANALYSES_KEY, 'list', seasonId ?? 0],
    queryFn: () => aiAnalysisApi.list(seasonId),
    enabled: ready,
  })
}

export function useAiAnalysis(id: number | null) {
  const ready = useAuthReady()
  return useQuery({
    queryKey: [...AI_ANALYSES_KEY, 'one', id],
    queryFn: () => aiAnalysisApi.get(id as number),
    enabled: ready && id != null,
    // o analiză salvată nu se mai schimbă
    staleTime: Infinity,
  })
}

/**
 * Generează o analiză nouă: o cerere plătită către modelul AI, care poate dura două minute.
 * Mesajele și salvarea în cache se fac aici, nu în componentă: rezultatul nu se pierde dacă între
 * timp utilizatorul a schimbat tabul (T65).
 */
export function useCreateAiAnalysis() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationKey: CREATE_AI_ANALYSIS_KEY,
    mutationFn: (payload: CreateAiAnalysisPayload) => aiAnalysisApi.create(payload),
    onSuccess: (analysis) => {
      queryClient.setQueryData([...AI_ANALYSES_KEY, 'one', analysis.id], analysis)
      queryClient.invalidateQueries({ queryKey: [...AI_ANALYSES_KEY, 'list'] })
      useNotificationStore
        .getState()
        .show('Analiza AI e gata și a fost salvată în Rapoarte → Analiză AI.', 'success')
    },
    onError: (error) =>
      useNotificationStore
        .getState()
        .show(getApiErrorMessage(error, 'Nu am putut genera analiza.'), 'error'),
  })
}
