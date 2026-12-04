import { api } from './axios'

// Analiza AI a consumurilor și costurilor (T24). Cifrele sunt calculate de API; modelul AI scrie
// doar concluziile, verificate apoi tot de API.

export type AiAnalysisType = 'optimizare_consumuri' | 'comparatie_sezoane' | 'comparatie_parcele'

/** standard = Claude Sonnet 5.5, premium = Claude Opus 5.5 */
export type AiAnalysisTier = 'standard' | 'premium'

export type AiRecommendationCategory =
  | 'motorina'
  | 'fertilizant'
  | 'seminte'
  | 'pesticid'
  | 'apa'
  | 'utilaje'
  | 'organizare_lucrari'
  | 'altele'

export type AiRecommendation = {
  priority: number
  category: AiRecommendationCategory
  parcel: string | null
  work_type: string | null
  finding: string
  possible_causes: string[]
  action: string
  /** doar o economie calculată de sistem (potential_savings), altfel null */
  estimated_savings_lei: number | null
  needs_agronomist: boolean
}

export type AiAnomaly = {
  parcel: string
  metric: string
  note: string
}

export type AiAnalysisResult = {
  summary: string
  recommendations: AiRecommendation[]
  anomalies: AiAnomaly[]
  data_gaps: string[]
}

export type AiAnalysis = {
  id: number
  season_id: number
  season_name: string
  analysis_type: AiAnalysisType
  tier: AiAnalysisTier
  /** modelul care a răspuns efectiv */
  model: string
  /** datele trimise modelului; doar la citirea unei singure analize */
  input_data?: unknown
  result: AiAnalysisResult
  input_tokens: number
  output_tokens: number
  cache_read_tokens: number
  cache_write_tokens: number
  /** null când modelul care a răspuns nu are preț cunoscut */
  cost_usd: number | null
  duration_ms: number
  created_by_name: string | null
  created_at: string
}

export type CreateAiAnalysisPayload = {
  season_id: number
  analysis_type: AiAnalysisType
  tier: AiAnalysisTier
}

export const aiAnalysisApi = {
  list: (seasonId?: number) =>
    api
      .get<AiAnalysis[]>('/ai-analyses', { params: seasonId ? { season_id: seasonId } : {} })
      .then((r) => r.data),

  get: (id: number) => api.get<AiAnalysis>(`/ai-analyses/${id}`).then((r) => r.data),

  create: (payload: CreateAiAnalysisPayload) =>
    api.post<AiAnalysis>('/ai-analyses', payload).then((r) => r.data),
}
