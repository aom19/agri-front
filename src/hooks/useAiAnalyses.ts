import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { aiAnalysisApi, type CreateAiAnalysisPayload } from '../api/aiAnalysis.api'
import { useAuthStore } from '../store/auth.store'

export const AI_ANALYSES_KEY = ['ai-analyses']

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

/** Generează o analiză nouă: o cerere plătită către modelul AI, care poate dura un minut. */
export function useCreateAiAnalysis() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateAiAnalysisPayload) => aiAnalysisApi.create(payload),
    onSuccess: (analysis) => {
      queryClient.setQueryData([...AI_ANALYSES_KEY, 'one', analysis.id], analysis)
      queryClient.invalidateQueries({ queryKey: [...AI_ANALYSES_KEY, 'list'] })
    },
  })
}
