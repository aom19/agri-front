import { useMemo, useState, type ReactNode } from 'react'
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Card,
  Chip,
  Divider,
  Stack,
  Typography,
} from '@mui/material'
import {
  AutoAwesomeOutlined,
  ExpandMoreOutlined,
  InfoOutlined,
  ScienceOutlined,
} from '@mui/icons-material'
import type {
  AiAnalysis,
  AiRecommendation,
  AiRecommendationCategory,
} from '../../../../api/aiAnalysis.api'
import { formatDateTime } from '../../../../utils/dateFormat'
import { formatDecimal, formatInt } from '../../reportUtils'
import {
  CATEGORY_COLORS,
  CATEGORY_LABELS,
  costInLei,
  formatLei,
  tierLabel,
  typeLabel,
} from './aiAnalysis.helpers'

function StatTile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <Card sx={{ p: { xs: 2, sm: 2.5 }, flex: 1, minWidth: 0 }}>
      <Typography sx={{ fontSize: '0.8rem', color: 'text.secondary' }}>{label}</Typography>
      <Typography
        sx={{ fontSize: { xs: '1.6rem', sm: '2rem' }, fontWeight: 700, lineHeight: 1.2, mt: 0.5 }}
      >
        {value}
      </Typography>
      {note && (
        <Typography sx={{ fontSize: '0.78rem', color: 'text.secondary', mt: 0.5 }}>
          {note}
        </Typography>
      )}
    </Card>
  )
}

function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box sx={{ mt: 1.25 }}>
      <Typography
        sx={{
          fontSize: '0.72rem',
          fontWeight: 700,
          textTransform: 'uppercase',
          letterSpacing: '0.04em',
          color: 'text.secondary',
        }}
      >
        {label}
      </Typography>
      {children}
    </Box>
  )
}

function RecommendationCard({ rec }: { rec: AiRecommendation }) {
  const where = [rec.parcel, rec.work_type].filter(Boolean).join(' · ')
  const color = CATEGORY_COLORS[rec.category] ?? CATEGORY_COLORS.altele
  return (
    <Card
      component="article"
      aria-label={`Recomandarea ${rec.priority}`}
      sx={{ p: 2.5, borderLeft: '6px solid', borderLeftColor: color, breakInside: 'avoid' }}
    >
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.5}
        sx={{ justifyContent: 'space-between', alignItems: { sm: 'flex-start' } }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Stack
            direction="row"
            spacing={1}
            useFlexGap
            sx={{ alignItems: 'center', flexWrap: 'wrap' }}
          >
            <Typography sx={{ fontWeight: 700, color, fontSize: '0.85rem' }}>
              #{rec.priority} · {CATEGORY_LABELS[rec.category] ?? rec.category}
            </Typography>
            {rec.needs_agronomist && (
              <Chip
                size="small"
                color="warning"
                variant="outlined"
                icon={<ScienceOutlined />}
                label="De confirmat cu un agronom"
              />
            )}
          </Stack>
          {where && (
            <Typography sx={{ fontWeight: 700, fontSize: '1rem', mt: 0.25 }}>{where}</Typography>
          )}
        </Box>
        {rec.estimated_savings_lei != null && (
          <Box sx={{ textAlign: { sm: 'right' }, flexShrink: 0 }}>
            <Typography sx={{ fontSize: '1.4rem', fontWeight: 700, color: 'success.main' }}>
              {formatLei(rec.estimated_savings_lei)}
            </Typography>
            <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              economie estimată
            </Typography>
          </Box>
        )}
      </Stack>
      <Section label="Ce arată datele">
        <Typography sx={{ fontSize: '0.92rem' }}>{rec.finding}</Typography>
      </Section>
      {rec.possible_causes.length > 0 && (
        <Section label="Cauze posibile">
          <Box component="ul" sx={{ m: 0, pl: 2.5, fontSize: '0.92rem' }}>
            {rec.possible_causes.map((cause, index) => (
              <li key={index}>{cause}</li>
            ))}
          </Box>
        </Section>
      )}
      <Section label="Ce faci">
        <Typography sx={{ fontSize: '0.92rem', fontWeight: 600 }}>{rec.action}</Typography>
      </Section>
    </Card>
  )
}

/** Costul, tokenii, modelul și datele trimise: doar pentru admin, într-o secțiune închisă. */
function TechnicalDetails({ analysis }: { analysis: AiAnalysis }) {
  const rows: [string, string][] = [
    [
      'Cost',
      `${costInLei(analysis.cost_usd)}${analysis.cost_usd == null ? '' : ` (${formatDecimal(analysis.cost_usd, 4)} $)`}`,
    ],
    [
      'Tokeni',
      `${formatInt(analysis.input_tokens)} intrare · ${formatInt(analysis.output_tokens)} ieșire · ${formatInt(analysis.cache_read_tokens)} din cache`,
    ],
    ['Durată', `${formatDecimal(analysis.duration_ms / 1000, 0)} s`],
    ['Model', analysis.model],
  ]
  return (
    <Accordion disableGutters variant="outlined" className="no-print">
      <AccordionSummary expandIcon={<ExpandMoreOutlined />}>
        <Typography sx={{ fontSize: '0.9rem' }}>Detalii tehnice (admin)</Typography>
      </AccordionSummary>
      <AccordionDetails>
        <Stack spacing={0.5} sx={{ mb: 1.5 }}>
          {rows.map(([label, value]) => (
            <Typography key={label} sx={{ fontSize: '0.85rem' }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>
                {label}:
              </Box>{' '}
              {value}
            </Typography>
          ))}
        </Stack>
        {analysis.input_data != null && (
          <>
            <Typography sx={{ fontSize: '0.85rem', fontWeight: 600, mb: 0.5 }}>
              Datele trimise modelului
            </Typography>
            <Box
              component="pre"
              sx={{
                m: 0,
                p: 1.5,
                maxHeight: 360,
                overflow: 'auto',
                fontSize: '0.75rem',
                bgcolor: 'action.hover',
                borderRadius: 1,
              }}
            >
              {JSON.stringify(analysis.input_data, null, 2)}
            </Box>
          </>
        )}
      </AccordionDetails>
    </Accordion>
  )
}

type Props = { analysis: AiAnalysis; isAdmin: boolean }

/** O analiză salvată, de citit de sus în jos: cifrele mari, concluzia, recomandările (T65). */
export default function AnalysisView({ analysis, isAdmin }: Props) {
  const { result } = analysis
  const [category, setCategory] = useState<AiRecommendationCategory | null>(null)

  const savings = result.recommendations.reduce(
    (sum, rec) => sum + (rec.estimated_savings_lei ?? 0),
    0
  )
  const withSavings = result.recommendations.filter((rec) => rec.estimated_savings_lei != null)
  const forAgronomist = result.recommendations.filter((rec) => rec.needs_agronomist).length
  const categories = useMemo(() => {
    const counts = new Map<AiRecommendationCategory, number>()
    result.recommendations.forEach((rec) =>
      counts.set(rec.category, (counts.get(rec.category) ?? 0) + 1)
    )
    return [...counts.entries()]
  }, [result.recommendations])
  const shown = result.recommendations
    .filter((rec) => category == null || rec.category === category)
    .sort((a, b) => a.priority - b.priority)

  return (
    <Stack spacing={2.5}>
      <Box>
        <Stack
          direction="row"
          spacing={1}
          useFlexGap
          sx={{ alignItems: 'center', flexWrap: 'wrap' }}
        >
          <Typography component="h2" sx={{ fontWeight: 700, fontSize: '1.25rem' }}>
            {typeLabel(analysis.analysis_type)} · {analysis.season_name}
          </Typography>
          {analysis.tier === 'premium' && (
            <Chip size="small" color="secondary" label={tierLabel(analysis.tier)} />
          )}
        </Stack>
        <Typography sx={{ fontSize: '0.85rem', color: 'text.secondary' }}>
          Generată pe {formatDateTime(analysis.created_at)}
          {analysis.created_by_name ? ` de ${analysis.created_by_name}` : ''}
        </Typography>
      </Box>

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        <StatTile
          label="Economie estimată"
          value={formatLei(savings)}
          note={
            withSavings.length > 0
              ? `din ${withSavings.length} ${withSavings.length === 1 ? 'recomandare calculată' : 'recomandări calculate'}`
              : 'nicio economie calculată'
          }
        />
        <StatTile
          label="Recomandări"
          value={formatInt(result.recommendations.length)}
          note={forAgronomist > 0 ? `${forAgronomist} de confirmat cu un agronom` : undefined}
        />
        <StatTile label="Anomalii" value={formatInt(result.anomalies.length)} />
      </Stack>

      <Alert icon={<AutoAwesomeOutlined />} severity="info" sx={{ fontSize: '0.95rem' }}>
        {result.summary}
      </Alert>

      <Box component="section" aria-label="Recomandări">
        <Stack
          direction="row"
          spacing={1}
          useFlexGap
          sx={{ alignItems: 'center', flexWrap: 'wrap', mb: 1.5 }}
        >
          <Typography component="h3" sx={{ fontWeight: 700, fontSize: '1.05rem', mr: 1 }}>
            Recomandări
          </Typography>
          {categories.length > 1 && (
            <Stack
              direction="row"
              spacing={0.75}
              useFlexGap
              className="no-print"
              sx={{ flexWrap: 'wrap' }}
              role="group"
              aria-label="Filtru pe categorie"
            >
              <Chip
                size="small"
                label={`Toate (${result.recommendations.length})`}
                color={category == null ? 'primary' : 'default'}
                variant={category == null ? 'filled' : 'outlined'}
                onClick={() => setCategory(null)}
              />
              {categories.map(([value, count]) => (
                <Chip
                  key={value}
                  size="small"
                  label={`${CATEGORY_LABELS[value] ?? value} (${count})`}
                  color={category === value ? 'primary' : 'default'}
                  variant={category === value ? 'filled' : 'outlined'}
                  onClick={() => setCategory(category === value ? null : value)}
                />
              ))}
            </Stack>
          )}
        </Stack>
        {shown.length === 0 ? (
          <Typography sx={{ color: 'text.secondary', fontSize: '0.9rem' }}>
            Nicio recomandare pentru acest sezon.
          </Typography>
        ) : (
          <Stack spacing={1.5}>
            {shown.map((rec) => (
              <RecommendationCard key={rec.priority} rec={rec} />
            ))}
          </Stack>
        )}
      </Box>

      {result.anomalies.length > 0 && (
        <Card component="section" aria-label="Anomalii" sx={{ p: 2.5 }}>
          <Typography component="h3" sx={{ fontWeight: 700, fontSize: '1.05rem', mb: 1 }}>
            Anomalii
          </Typography>
          <Stack divider={<Divider />} spacing={1}>
            {result.anomalies.map((anomaly, index) => (
              <Box key={index}>
                <Typography sx={{ fontSize: '0.9rem', fontWeight: 600 }}>
                  {anomaly.parcel} · {anomaly.metric}
                </Typography>
                <Typography sx={{ fontSize: '0.88rem', color: 'text.secondary' }}>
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

      {isAdmin && <TechnicalDetails analysis={analysis} />}
    </Stack>
  )
}
