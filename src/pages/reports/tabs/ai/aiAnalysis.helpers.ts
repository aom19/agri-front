import type {
  AiAnalysis,
  AiAnalysisTier,
  AiAnalysisType,
  AiRecommendationCategory,
} from '../../../../api/aiAnalysis.api'
import { formatDateTime } from '../../../../utils/dateFormat'
import { formatDecimal } from '../../reportUtils'

export const ANALYSIS_TYPES: { value: AiAnalysisType; label: string; description: string }[] = [
  {
    value: 'optimizare_consumuri',
    label: 'Optimizarea consumurilor',
    description: 'Unde se consumă peste normă și cât se poate economisi.',
  },
  {
    value: 'comparatie_sezoane',
    label: 'Comparație între sezoane',
    description: 'Ce s-a schimbat față de sezonul anterior, pe fiecare teren.',
  },
  {
    value: 'comparatie_parcele',
    label: 'Comparație între terenuri',
    description: 'Terenurile cu aceeași cultură, față de media și cel mai bun din fermă.',
  },
]

// Numele modelelor nu apar în alegere: utilizatorul alege nivelul raportului.
export const TIERS: { value: AiAnalysisTier; label: string; description: string; cost: string }[] =
  [
    {
      value: 'standard',
      label: 'Raport standard',
      description: 'Analiză rapidă, pentru verificări uzuale.',
      cost: '~1–2 lei',
    },
    {
      value: 'premium',
      label: 'Raport premium',
      description: 'Analiză mai atentă, pe cel mai capabil model.',
      cost: '~2–4 lei',
    },
  ]

export const CATEGORY_LABELS: Record<AiRecommendationCategory, string> = {
  motorina: 'Motorină',
  fertilizant: 'Fertilizant',
  seminte: 'Semințe',
  pesticid: 'Pesticide',
  apa: 'Apă',
  utilaje: 'Utilaje',
  organizare_lucrari: 'Organizarea lucrărilor',
  altele: 'Altele',
}

/** Banda colorată a recomandării, după categorie. */
export const CATEGORY_COLORS: Record<AiRecommendationCategory, string> = {
  motorina: '#c0612b',
  fertilizant: '#2d8653',
  seminte: '#b8901a',
  pesticid: '#8a4fb0',
  apa: '#2a7ab8',
  utilaje: '#5d6b75',
  organizare_lucrari: '#1a8a8a',
  altele: '#9aa5a0',
}

export const typeLabel = (value: AiAnalysisType) =>
  ANALYSIS_TYPES.find((item) => item.value === value)?.label ?? value
export const tierLabel = (value: AiAnalysisTier) =>
  TIERS.find((item) => item.value === value)?.label ?? value

export const formatLei = (value: number, decimals = 0) => `${formatDecimal(value, decimals)} lei`

/**
 * Modelul AI se plătește în dolari; în aplicație costul apare în lei (T65), la un curs aproximativ,
 * suficient pentru o sumă de câțiva lei.
 */
export const LEI_PER_USD = 4.6

export const costInLei = (costUsd: number | null) =>
  costUsd == null ? 'necunoscut' : `≈ ${formatDecimal(costUsd * LEI_PER_USD, 2)} lei`

/** Eticheta din selector: „Analiza din 03.12.2026, 10:00 · Optimizarea consumurilor (premium)”. */
export const analysisOptionLabel = (
  analysis: Pick<AiAnalysis, 'created_at' | 'analysis_type' | 'tier'>
) =>
  `Analiza din ${formatDateTime(analysis.created_at)} · ${typeLabel(analysis.analysis_type)}${
    analysis.tier === 'premium' ? ' (premium)' : ''
  }`

/** Pașii afișați cât timp se generează analiza, cu secunda de la care începe fiecare. */
export const PROGRESS_STEPS = [
  { from: 0, label: 'Citesc datele sezonului' },
  { from: 8, label: 'Analizez consumurile și costurile' },
  { from: 45, label: 'Scriu recomandările' },
]
