import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Card,
  Chip,
  Divider,
  Grid,
  LinearProgress,
  List,
  ListItemButton,
  ListItemText,
  MenuItem,
  Skeleton,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import {
  AutoAwesomeOutlined,
  ExpandMoreOutlined,
  InfoOutlined,
  ScienceOutlined,
  SavingsOutlined,
} from '@mui/icons-material'
import type {
  AiAnalysis,
  AiAnalysisTier,
  AiAnalysisType,
  AiRecommendation,
  AiRecommendationCategory,
} from '../../../api/aiAnalysis.api'
import ModalConfirmAction from '../../../components/ModalConfirmAction'
import { useAiAnalyses, useAiAnalysis, useCreateAiAnalysis } from '../../../hooks/useAiAnalyses'
import { useSeasons } from '../../../hooks/useCrops'
import { useHasPermission } from '../../../hooks/usePermissions'
import { useNotificationStore } from '../../../store/notification.store'
import { formatDateTime } from '../../../utils/dateFormat'
import { getApiErrorMessage } from '../../../utils/getApiErrorMessage'
import { formatDecimal, formatInt } from '../reportUtils'
import { ReportError } from '../components/ReportStates'

const ANALYSIS_TYPES: { value: AiAnalysisType; label: string; description: string }[] = [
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
const TIERS: { value: AiAnalysisTier; label: string; description: string; cost: string }[] = [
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

const CATEGORY_LABELS: Record<AiRecommendationCategory, string> = {
  motorina: 'Motorină',
  fertilizant: 'Fertilizant',
  seminte: 'Semințe',
  pesticid: 'Pesticide',
  apa: 'Apă',
  utilaje: 'Utilaje',
  organizare_lucrari: 'Organizarea lucrărilor',
  altele: 'Altele',
}

const typeLabel = (value: AiAnalysisType) =>
  ANALYSIS_TYPES.find((item) => item.value === value)?.label ?? value
const tierLabel = (value: AiAnalysisTier) =>
  TIERS.find((item) => item.value === value)?.label ?? value
const formatLei = (value: number) => `${formatDecimal(value, 2)} lei`
const formatUsd = (value: number | null) =>
  value == null ? 'necunoscut' : `${formatDecimal(value, 4)} $`

function RecommendationCard({ rec }: { rec: AiRecommendation }) {
  const where = [rec.parcel, rec.work_type].filter(Boolean).join(' · ')
  return (
    <Card variant="outlined" sx={{ p: 2 }}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <Chip size="small" color="primary" label={`#${rec.priority}`} />
        <Chip
          size="small"
          variant="outlined"
          label={CATEGORY_LABELS[rec.category] ?? rec.category}
        />
        {where && <Typography sx={{ fontSize: '0.85rem', fontWeight: 600 }}>{where}</Typography>}
        <Box sx={{ flex: 1 }} />
        {rec.estimated_savings_lei != null && (
          <Chip
            size="small"
            color="success"
            icon={<SavingsOutlined />}
            label={`Economie estimată: ${formatLei(rec.estimated_savings_lei)}`}
          />
        )}
        {rec.needs_agronomist && (
          <Chip
            size="small"
            color="warning"
            icon={<ScienceOutlined />}
            label="De confirmat cu un agronom"
          />
        )}
      </Stack>
      <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1.5 }}>
        Ce arată datele
      </Typography>
      <Typography sx={{ fontSize: '0.9rem' }}>{rec.finding}</Typography>
      {rec.possible_causes.length > 0 && (
        <>
          <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1 }}>
            Cauze posibile
          </Typography>
          <Box component="ul" sx={{ m: 0, pl: 2.5, fontSize: '0.9rem' }}>
            {rec.possible_causes.map((cause, index) => (
              <li key={index}>{cause}</li>
            ))}
          </Box>
        </>
      )}
      <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1 }}>Ce faci</Typography>
      <Typography sx={{ fontSize: '0.9rem', fontWeight: 600 }}>{rec.action}</Typography>
    </Card>
  )
}

function AnalysisView({ analysis }: { analysis: AiAnalysis }) {
  const { result } = analysis
  return (
    <Stack spacing={2}>
      <Card sx={{ p: 2.5 }}>
        <Stack
          direction="row"
          spacing={1}
          useFlexGap
          sx={{ alignItems: 'center', flexWrap: 'wrap', mb: 1 }}
        >
          <Typography sx={{ fontWeight: 700, fontSize: '1.05rem' }}>
            {typeLabel(analysis.analysis_type)} · {analysis.season_name}
          </Typography>
          <Chip
            size="small"
            color={analysis.tier === 'premium' ? 'secondary' : 'default'}
            label={tierLabel(analysis.tier)}
          />
        </Stack>
        <Typography sx={{ fontSize: '0.8rem', color: 'text.secondary' }}>
          {formatDateTime(analysis.created_at)}
          {analysis.created_by_name ? ` · ${analysis.created_by_name}` : ''} · cost{' '}
          {formatUsd(analysis.cost_usd)} · {formatInt(analysis.input_tokens)} +{' '}
          {formatInt(analysis.output_tokens)} tokeni ·{' '}
          {formatDecimal(analysis.duration_ms / 1000, 0)} s · {analysis.model}
        </Typography>
        <Alert icon={<AutoAwesomeOutlined />} severity="info" sx={{ mt: 2 }}>
          {result.summary}
        </Alert>
      </Card>

      <Box>
        <Typography sx={{ fontWeight: 600, mb: 1 }}>Recomandări</Typography>
        {result.recommendations.length === 0 ? (
          <Typography sx={{ color: 'text.secondary', fontSize: '0.9rem' }}>
            Nicio recomandare pentru acest sezon.
          </Typography>
        ) : (
          <Stack spacing={1.5}>
            {result.recommendations.map((rec) => (
              <RecommendationCard key={rec.priority} rec={rec} />
            ))}
          </Stack>
        )}
      </Box>

      {result.anomalies.length > 0 && (
        <Card sx={{ p: 2.5 }}>
          <Typography sx={{ fontWeight: 600, mb: 1 }}>Anomalii</Typography>
          <Stack divider={<Divider />} spacing={1}>
            {result.anomalies.map((anomaly, index) => (
              <Box key={index}>
                <Typography sx={{ fontSize: '0.85rem', fontWeight: 600 }}>
                  {anomaly.parcel} · {anomaly.metric}
                </Typography>
                <Typography sx={{ fontSize: '0.85rem', color: 'text.secondary' }}>
                  {anomaly.note}
                </Typography>
              </Box>
            ))}
          </Stack>
        </Card>
      )}

      {result.data_gaps.length > 0 && (
        <Alert severity="warning" icon={<InfoOutlined />}>
          <Typography sx={{ fontWeight: 600, fontSize: '0.9rem' }}>
            Date care lipsesc pentru o concluzie mai sigură
          </Typography>
          <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
            {result.data_gaps.map((gap, index) => (
              <li key={index}>{gap}</li>
            ))}
          </Box>
        </Alert>
      )}

      {analysis.input_data != null && (
        <Accordion disableGutters variant="outlined">
          <AccordionSummary expandIcon={<ExpandMoreOutlined />}>
            <Typography sx={{ fontSize: '0.9rem' }}>Datele trimise modelului AI</Typography>
          </AccordionSummary>
          <AccordionDetails>
            <Box
              component="pre"
              sx={{ m: 0, maxHeight: 360, overflow: 'auto', fontSize: '0.75rem' }}
            >
              {JSON.stringify(analysis.input_data, null, 2)}
            </Box>
          </AccordionDetails>
        </Accordion>
      )}
    </Stack>
  )
}

export default function AiAnalysisTab() {
  const [searchParams, setSearchParams] = useSearchParams()
  const canGenerate = useHasPermission('ai_analysis:write')
  const show = useNotificationStore((state) => state.show)
  const { data: seasons } = useSeasons()
  const createAnalysis = useCreateAiAnalysis()
  const [analysisType, setAnalysisType] = useState<AiAnalysisType>('optimizare_consumuri')
  const [tier, setTier] = useState<AiAnalysisTier>('standard')
  const [confirmOpen, setConfirmOpen] = useState(false)

  const setParam = (name: string, value: string | null) =>
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        if (value) next.set(name, value)
        else next.delete(name)
        return next
      },
      { replace: true }
    )

  const activeSeason = useMemo(
    () => (seasons ?? []).find((season) => season.is_active) ?? seasons?.[0],
    [seasons]
  )
  const seasonId = Number(searchParams.get('ai_season')) || activeSeason?.id
  const selectedId = Number(searchParams.get('ai')) || null
  const history = useAiAnalyses(seasonId)
  const selected = useAiAnalysis(selectedId)

  // fără o analiză aleasă, se deschide cea mai recentă din sezon
  useEffect(() => {
    if (selectedId == null && history.data && history.data.length > 0) {
      setParam('ai', String(history.data[0].id))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, history.data])

  const tierInfo = TIERS.find((item) => item.value === tier) ?? TIERS[0]
  const generate = () => {
    if (!seasonId) return
    setConfirmOpen(false)
    createAnalysis.mutate(
      { season_id: seasonId, analysis_type: analysisType, tier },
      {
        onSuccess: (analysis) => {
          setParam('ai', String(analysis.id))
          show('Analiza e gata și a fost salvată.', 'success')
        },
        onError: (error) => show(getApiErrorMessage(error, 'Nu am putut genera analiza.'), 'error'),
      }
    )
  }

  return (
    <Stack spacing={2.5}>
      <Card component="section" aria-label="Generează o analiză AI" sx={{ p: 2.5 }}>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField
              select
              fullWidth
              size="small"
              label="Sezon"
              value={seasonId ? String(seasonId) : ''}
              onChange={(event) => {
                setParam('ai_season', event.target.value)
                setParam('ai', null)
              }}
            >
              {(seasons ?? []).map((season) => (
                <MenuItem key={season.id} value={String(season.id)}>
                  {season.name}
                  {season.is_active ? ' (activ)' : ''}
                </MenuItem>
              ))}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, md: 8 }}>
            <TextField
              select
              fullWidth
              size="small"
              label="Tip analiză"
              value={analysisType}
              onChange={(event) => setAnalysisType(event.target.value as AiAnalysisType)}
              helperText={ANALYSIS_TYPES.find((item) => item.value === analysisType)?.description}
            >
              {ANALYSIS_TYPES.map((item) => (
                <MenuItem key={item.value} value={item.value}>
                  {item.label}
                </MenuItem>
              ))}
            </TextField>
          </Grid>
          <Grid size={12}>
            <ToggleButtonGroup
              exclusive
              fullWidth
              value={tier}
              onChange={(_, value: AiAnalysisTier | null) => value && setTier(value)}
              aria-label="Nivelul raportului"
            >
              {TIERS.map((item) => (
                <ToggleButton
                  key={item.value}
                  value={item.value}
                  sx={{ textTransform: 'none', display: 'block', textAlign: 'left', py: 1.25 }}
                >
                  <Typography sx={{ fontWeight: 700, fontSize: '0.95rem' }}>
                    {item.label}
                    <Typography
                      component="span"
                      sx={{ fontWeight: 400, ml: 1, fontSize: '0.8rem' }}
                    >
                      {item.cost} / analiză
                    </Typography>
                  </Typography>
                  <Typography sx={{ fontSize: '0.8rem', color: 'text.secondary' }}>
                    {item.description}
                  </Typography>
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          </Grid>
          {canGenerate && (
            <Grid size={12}>
              <Button
                variant="contained"
                startIcon={<AutoAwesomeOutlined />}
                disabled={!seasonId || createAnalysis.isPending}
                onClick={() => setConfirmOpen(true)}
              >
                {createAnalysis.isPending ? 'Se analizează…' : 'Generează analiza'}
              </Button>
            </Grid>
          )}
        </Grid>
        {createAnalysis.isPending && (
          <Box sx={{ mt: 2 }}>
            <LinearProgress />
            <Typography sx={{ fontSize: '0.8rem', color: 'text.secondary', mt: 1 }}>
              Modelul AI citește datele sezonului. De obicei durează între 30 de secunde și 2
              minute.
            </Typography>
          </Box>
        )}
      </Card>

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, md: 4 }}>
          <Card sx={{ p: 1 }}>
            <Typography sx={{ fontWeight: 600, px: 1.5, pt: 1 }}>Analize salvate</Typography>
            {history.isPending ? (
              <Stack spacing={1} sx={{ p: 1.5 }}>
                {[0, 1, 2].map((index) => (
                  <Skeleton key={index} variant="rounded" height={48} />
                ))}
              </Stack>
            ) : history.isError ? (
              <Box sx={{ p: 1.5 }}>
                <ReportError
                  message="Nu am putut încărca analizele salvate."
                  onRetry={() => history.refetch()}
                />
              </Box>
            ) : history.data.length === 0 ? (
              <Typography sx={{ color: 'text.secondary', fontSize: '0.85rem', p: 1.5 }}>
                Nicio analiză pentru acest sezon.
                {canGenerate ? ' Generează prima analiză mai sus.' : ''}
              </Typography>
            ) : (
              <List dense>
                {history.data.map((item) => (
                  <ListItemButton
                    key={item.id}
                    selected={item.id === selectedId}
                    onClick={() => setParam('ai', String(item.id))}
                    sx={{ borderRadius: 1 }}
                  >
                    <ListItemText
                      primary={`${typeLabel(item.analysis_type)} · ${tierLabel(item.tier)}`}
                      secondary={`${formatDateTime(item.created_at)} · ${formatUsd(item.cost_usd)}`}
                    />
                  </ListItemButton>
                ))}
              </List>
            )}
          </Card>
        </Grid>
        <Grid size={{ xs: 12, md: 8 }}>
          {selectedId == null ? (
            <Card sx={{ p: 3, textAlign: 'center' }}>
              <Typography sx={{ color: 'text.secondary' }}>
                Alege o analiză din listă sau generează una nouă.
              </Typography>
            </Card>
          ) : selected.isPending ? (
            <Skeleton variant="rounded" height={420} />
          ) : selected.isError ? (
            <ReportError
              message="Nu am putut încărca analiza."
              onRetry={() => selected.refetch()}
            />
          ) : (
            <AnalysisView analysis={selected.data} />
          )}
        </Grid>
      </Grid>

      <ModalConfirmAction
        open={confirmOpen}
        title="Generezi o analiză AI?"
        description={`${tierInfo.label} pentru ${
          seasons?.find((season) => season.id === seasonId)?.name ?? 'sezonul ales'
        }: ${typeLabel(analysisType).toLowerCase()}. Cererea către modelul AI costă ${tierInfo.cost} și durează până la 2 minute. Analiza se salvează și o poți redeschide gratuit.`}
        confirmText="Generează"
        onClose={() => setConfirmOpen(false)}
        onConfirm={generate}
      />
    </Stack>
  )
}
