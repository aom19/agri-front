import { CheckCircle } from '@mui/icons-material'
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  Grid,
  ListSubheader,
  MenuItem,
  Stack,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { BarChart } from '@mui/x-charts/BarChart'
import { useSearchParams } from 'react-router-dom'
import type { CostBreakdown, ReportVarietyComparison } from '../../../api/reports.api'
import ResponsiveTable from '../../../components/ResponsiveTable'
import { useReportVarieties } from '../../../hooks/useReports'
import { shortSeasonName } from '../../crops/catalog/catalogStats'
import ChartCard from '../components/ChartCard'
import { ReportError, ReportLoading } from '../components/ReportStates'
import StatTile from '../components/StatTile'
import { NEUTRAL_INK, SERIES_COLORS, formatCompact, formatDecimal, formatHa } from '../reportUtils'
import {
  MAX_COMPARED,
  commonSeasons,
  cropYield,
  defaultVarieties,
  harvestedSeasons,
  sameSeasons,
  summarizeVariety,
  varietyOptions,
  varietyYield,
  type SeasonScope,
  type VarietyOption,
  type VarietySummary,
} from '../varietyCompare'

const COST_PARTS: { key: keyof CostBreakdown; label: string }[] = [
  { key: 'consumables_cost', label: 'Consumabile' },
  { key: 'fuel_cost', label: 'Motorină' },
  { key: 'labour_cost', label: 'Manoperă' },
  { key: 'machine_cost', label: 'Utilaje' },
]

/** Un hibrid din comparație, cu culoarea lui din grafice și cifrele din sezoanele alese. */
type Compared = VarietyOption & { color: string; stats: VarietySummary }

type Metric = {
  label: string
  hint?: string
  value: (stats: VarietySummary) => number | null
  format: (value: number) => string
  better?: 'higher' | 'lower'
  /** Rămâne corect și când hibrizii au fost semănați în ani diferiți. */
  anySeasons?: boolean
}

const lei = (suffix: string) => (value: number) => `${formatDecimal(value, 0)} lei${suffix}`
const signedPercent = (value: number) => {
  const rounded = Math.round(value * 10) / 10
  return `${rounded > 0 ? '+' : ''}${formatDecimal(rounded, 1)}%`
}

/** „t” se citește „tonă” în etichete: „Cost pe tonă”. */
const unitName = (unit: string) => (unit === 't' ? 'tonă' : unit)

function buildMetrics(unit: string, compared: Compared[]): Metric[] {
  const showCompromised = compared.some((item) => item.stats.compromised > 0)
  // după recoltă cele două suprafețe sunt egale; a doua apare doar când spune ceva
  const showHarvested = compared.some(
    (item) => formatHa(item.stats.harvestedArea) !== formatHa(item.stats.plantedArea)
  )
  return [
    { label: 'Suprafață semănată', value: (s) => s.plantedArea, format: formatHa },
    ...(showHarvested
      ? [
          {
            label: 'Suprafață recoltată',
            value: (s: VarietySummary) => s.harvestedArea,
            format: formatHa,
          },
        ]
      : []),
    {
      label: 'Producție',
      value: (s) => (s.harvestedArea > 0 ? s.production : null),
      format: (value) => `${formatDecimal(value, 1)} ${unit}`,
    },
    ...(showCompromised
      ? [
          {
            label: 'Terenuri compromise',
            hint: 'nu intră în medii',
            value: (s: VarietySummary) => s.compromised,
            format: (value: number) => formatDecimal(value, 0),
          },
        ]
      : []),
    {
      label: 'Randament mediu',
      value: (s) => s.yieldPerHa,
      format: (value) => `${formatDecimal(value, 2)} ${unit}/ha`,
      better: 'higher',
    },
    {
      label: 'Față de media culturii',
      hint: 'în aceleași sezoane',
      value: (s) => s.vsCropPercent,
      format: signedPercent,
      better: 'higher',
      anySeasons: true,
    },
    {
      label: 'Cost pe hectar',
      hint: 'consumabile, motorină, manoperă, utilaje',
      value: (s) => s.costPerHa,
      format: lei('/ha'),
      better: 'lower',
    },
    {
      label: `Cost pe ${unitName(unit)}`,
      value: (s) => s.costPerUnit,
      format: lei(`/${unit}`),
      better: 'lower',
    },
    {
      label: 'Venit pe hectar',
      hint: 'din vânzările de până acum',
      value: (s) => s.revenuePerHa,
      format: lei('/ha'),
      better: 'higher',
    },
    {
      label: 'Profit pe hectar',
      value: (s) => s.profitPerHa,
      format: lei('/ha'),
      better: 'higher',
    },
  ]
}

/** Hibridul cel mai bun la un indicator; null dacă doar unul are cifra sau sunt la egalitate. */
function bestOf(compared: Compared[], metric: Metric) {
  const sign = metric.better === 'lower' ? -1 : 1
  const ranked = compared
    .flatMap((item) => {
      const value = metric.value(item.stats)
      return value == null ? [] : [{ item, value }]
    })
    .sort((a, b) => sign * (b.value - a.value))
  if (!metric.better || ranked.length < 2) return null
  // la egalitate după rotunjire nu există un câștigător
  return metric.format(ranked[0].value) === metric.format(ranked[1].value)
    ? null
    : { ...ranked[0], next: ranked[1] }
}

function VarietyName({ item }: { item: Compared }) {
  return (
    <Stack
      component="span"
      direction="row"
      spacing={0.75}
      sx={{ alignItems: 'center', display: 'inline-flex' }}
    >
      <Box
        component="span"
        sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: item.color, flexShrink: 0 }}
      />
      <span>{item.name}</span>
    </Stack>
  )
}

export default function VarietyCompare({ fieldId }: { fieldId?: string }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const cropParam = Number(searchParams.get('crop')) || undefined
  const { data, isPending, isError, refetch } = useReportVarieties(cropParam, fieldId)

  const setParams = (patch: Record<string, string | null>) => {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        for (const [key, value] of Object.entries(patch)) {
          if (value) next.set(key, value)
          else next.delete(key)
        }
        return next
      },
      { replace: true }
    )
  }

  if (isPending) return <ReportLoading />
  if (isError || !data) return <ReportError onRetry={() => refetch()} />
  if (!data.crop) {
    return (
      <Alert severity="info">
        Nu s-a semănat încă niciun hibrid. Alege hibridul la cultura de pe teren, în pagina Culturi,
        și apare aici.
      </Alert>
    )
  }

  const options = varietyOptions(data)
  const requested = (searchParams.get('hybrids') ?? '').split(',').map(Number)
  const known = options.filter((option) => requested.includes(option.id)).map((item) => item.id)
  const selected = searchParams.has('hybrids') ? known : defaultVarieties(data, options)

  const toggle = (id: number) => {
    const next = selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id]
    // „0” ține minte că s-au scos toți, altfel s-ar întoarce alegerea de la început
    setParams({ hybrids: next.join(',') || '0' })
  }

  const harvested = harvestedSeasons(data)
  const common = commonSeasons(data, selected)
  const scopeParam = searchParams.get('seasons')
  const oneSeason = harvested.find((season) => String(season.id) === scopeParam)
  const scope: SeasonScope =
    oneSeason?.id ?? (scopeParam === 'all' || common.length === 0 ? 'all' : 'common')
  const scopeSeasons =
    scope === 'common' ? common : scope === 'all' ? data.seasons : oneSeason ? [oneSeason] : []
  const seasonIds = scopeSeasons.map((season) => season.id)

  // culoarea ține de hibrid, nu de locul lui în selecție
  const colorOf = (id: number) => {
    const order = options.length <= SERIES_COLORS.length ? options.map((item) => item.id) : selected
    return SERIES_COLORS[order.indexOf(id)] ?? NEUTRAL_INK
  }
  const compared: Compared[] = options
    .filter((option) => selected.includes(option.id))
    .map((option) => ({
      ...option,
      color: colorOf(option.id),
      stats: summarizeVariety(data, option.id, seasonIds),
    }))

  const labels = (list: { name: string }[]) =>
    list.map((season) => shortSeasonName(season.name)).join(', ')

  return (
    <Stack spacing={2.5}>
      <Card sx={{ p: 2 }}>
        <Stack spacing={2}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <TextField
              select
              size="small"
              label="Cultură"
              value={String(data.crop.crop_id)}
              onChange={(event) =>
                setParams({ crop: event.target.value, hybrids: null, seasons: null })
              }
              sx={{ minWidth: 220 }}
            >
              {data.crops.map((crop) => (
                <MenuItem key={crop.crop_id} value={String(crop.crop_id)}>
                  {crop.crop_name} ·{' '}
                  {crop.varieties_count === 1 ? 'un hibrid' : `${crop.varieties_count} hibrizi`}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              size="small"
              label="Sezoane"
              value={String(scope)}
              onChange={(event) => setParams({ seasons: event.target.value })}
              sx={{ minWidth: 280 }}
            >
              <MenuItem value="common" disabled={common.length === 0}>
                {common.length > 0
                  ? `Sezoanele comune (${labels(common)})`
                  : 'Sezoanele comune (niciunul)'}
              </MenuItem>
              <MenuItem value="all">Toate sezoanele</MenuItem>
              {harvested.length > 0 && <ListSubheader>Un singur sezon</ListSubheader>}
              {harvested.map((season) => (
                <MenuItem key={season.id} value={String(season.id)}>
                  {season.name}
                </MenuItem>
              ))}
            </TextField>
          </Stack>
          <Stack
            direction="row"
            useFlexGap
            spacing={1}
            role="group"
            aria-label="Hibrizii comparați"
            sx={{ flexWrap: 'wrap', alignItems: 'center' }}
          >
            {options.map((option) => {
              const active = selected.includes(option.id)
              return (
                <Chip
                  key={option.id}
                  clickable
                  label={option.name}
                  variant={active ? 'filled' : 'outlined'}
                  onClick={() => toggle(option.id)}
                  disabled={!active && selected.length >= MAX_COMPARED}
                  aria-pressed={active}
                  icon={
                    <Box
                      component="span"
                      sx={{
                        width: 12,
                        height: 12,
                        borderRadius: '50%',
                        border: `2px solid ${active ? colorOf(option.id) : '#9fb0a7'}`,
                        bgcolor: active ? colorOf(option.id) : 'transparent',
                      }}
                    />
                  }
                  sx={{ fontWeight: 600, '& .MuiChip-icon': { ml: 1.25, mr: -0.25 } }}
                />
              )
            })}
          </Stack>
          <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
            Apasă pe un hibrid ca să-l scoți sau să-l pui la loc. Din filtrele de sus se aplică doar
            terenul; mediile și costurile sunt de pe terenurile recoltate.
          </Typography>
        </Stack>
      </Card>

      {compared.length < 2 ? (
        <Alert severity="info">
          {options.length < 2
            ? `La ${data.crop.crop_name} s-a semănat un singur hibrid, deci nu are cu ce se compara.`
            : 'Alege cel puțin doi hibrizi de comparat.'}
        </Alert>
      ) : (
        <VarietyResult
          report={data}
          compared={compared}
          unit={data.crop.yield_unit}
          seasons={scopeSeasons.filter((season) => harvested.includes(season))}
          onUseCommon={
            common.length > 0 && scope === 'all'
              ? () => setParams({ seasons: 'common' })
              : undefined
          }
        />
      )}
    </Stack>
  )
}

type VarietyResultProps = {
  report: ReportVarietyComparison
  compared: Compared[]
  unit: string
  seasons: ReportVarietyComparison['seasons']
  onUseCommon?: () => void
}

function VarietyResult({ report, compared, unit, seasons, onUseCommon }: VarietyResultProps) {
  const fair = sameSeasons(compared.map((item) => item.stats))
  const metrics = buildMetrics(unit, compared)
  const seasonText = (item: Compared) =>
    seasons
      .filter((season) => item.stats.seasonIds.includes(season.id))
      .map((season) => shortSeasonName(season.name))
      .join(', ') || 'nerecoltat'

  // în ani diferiți, doar poziția față de media culturii se poate compara
  const highlights = [
    fair
      ? { title: 'Cel mai mare randament', label: 'Randament mediu' }
      : { title: 'Cel mai bun față de media culturii', label: 'Față de media culturii' },
    { title: `Cel mai mic cost pe ${unitName(unit)}`, label: `Cost pe ${unitName(unit)}` },
    { title: 'Cel mai mare profit pe hectar', label: 'Profit pe hectar' },
  ].flatMap(({ title, label }) => {
    const metric = metrics.find((item) => item.label === label)!
    const best = fair || metric.anySeasons ? bestOf(compared, metric) : null
    return best ? [{ title, metric, best }] : []
  })

  return (
    <Stack spacing={2.5}>
      {!fair && (
        <Alert
          severity="warning"
          action={
            onUseCommon && (
              <Button color="inherit" size="small" onClick={onUseCommon}>
                Doar sezoanele comune
              </Button>
            )
          }
        >
          Hibrizii nu au fost recoltați în aceleași sezoane (
          {compared.map((item) => `${item.name}: ${seasonText(item)}`).join(' · ')}). Un an secetos
          trage în jos media celor semănați atunci, așa că uită-te la rândul „Față de media
          culturii”.
        </Alert>
      )}

      {highlights.length > 0 && (
        <Grid container spacing={2.5}>
          {highlights.map(({ title, metric, best }) => (
            <Grid key={title} size={{ xs: 12, sm: 4 }}>
              <StatTile
                label={title}
                value={best.item.name}
                hint={`${metric.format(best.value)}; urmează ${best.next.item.name}, ${metric.format(best.next.value)}`}
                accent={best.item.color}
              />
            </Grid>
          ))}
        </Grid>
      )}

      <Card sx={{ overflowX: 'auto' }}>
        <ResponsiveTable size="small" aria-label="Comparația hibrizilor">
          <TableHead>
            <TableRow>
              <TableCell sx={{ fontWeight: 700 }}>Indicator</TableCell>
              {compared.map((item) => (
                <TableCell key={item.id} align="right" sx={{ fontWeight: 700 }}>
                  <VarietyName item={item} />
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            <TableRow hover>
              <TableCell sx={{ color: 'text.secondary' }}>Sezoane recoltate</TableCell>
              {compared.map((item) => (
                <TableCell key={item.id} align="right">
                  {seasonText(item)}
                </TableCell>
              ))}
            </TableRow>
            {metrics.map((metric) => {
              const best = fair || metric.anySeasons ? bestOf(compared, metric) : null
              return (
                <TableRow key={metric.label} hover>
                  <TableCell sx={{ color: 'text.secondary' }}>
                    {metric.label}
                    {metric.hint && (
                      <Typography component="div" sx={{ fontSize: '0.7rem', color: '#7a8b82' }}>
                        {metric.hint}
                      </Typography>
                    )}
                  </TableCell>
                  {compared.map((item) => {
                    const value = metric.value(item.stats)
                    const isBest = best?.item.id === item.id
                    return (
                      <TableCell
                        key={item.id}
                        align="right"
                        sx={{ fontWeight: isBest ? 800 : 500, whiteSpace: 'nowrap' }}
                      >
                        <Box
                          component="span"
                          sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}
                        >
                          {isBest && (
                            <CheckCircle
                              titleAccess="Cel mai bun"
                              sx={{ fontSize: 16, color: '#056849' }}
                            />
                          )}
                          {value == null ? '-' : metric.format(value)}
                        </Box>
                      </TableCell>
                    )
                  })}
                </TableRow>
              )
            })}
          </TableBody>
        </ResponsiveTable>
      </Card>

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, lg: 7 }}>
          <ChartCard
            title="Randament pe sezoane"
            subtitle={`${unit}/ha; media culturii e pe toate terenurile ei din sezon`}
            isEmpty={seasons.length === 0}
            emptyText="Randamentele apar după prima recoltă înregistrată."
          >
            <BarChart
              xAxis={[
                { scaleType: 'band', data: seasons.map((season) => shortSeasonName(season.name)) },
              ]}
              yAxis={[{ valueFormatter: (value: number) => formatDecimal(value, 1) }]}
              series={[
                ...compared.map((item) => ({
                  data: seasons.map((season) => varietyYield(report, item.id, season.id)),
                  label: item.name,
                  color: item.color as string,
                })),
                {
                  data: seasons.map((season) => cropYield(report, season.id)),
                  label: 'Media culturii',
                  color: '#b4bfb9',
                },
              ].map((series) => ({
                ...series,
                valueFormatter: (value: number | null) =>
                  value == null ? 'nerecoltat' : `${formatDecimal(value, 2)} ${unit}/ha`,
              }))}
              borderRadius={4}
              grid={{ horizontal: true }}
              height={320}
              slotProps={{
                legend: {
                  position: { vertical: 'bottom', horizontal: 'center' },
                  direction: 'horizontal',
                },
              }}
              margin={{ left: 0, right: 8, top: 8 }}
            />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, lg: 5 }}>
          <ChartCard
            title="Din ce vine costul"
            subtitle="Lei pe hectar recoltat"
            isEmpty={compared.every((item) => item.stats.costPerHa == null)}
            emptyText="Costurile apar după primele lucrări finalizate."
          >
            <BarChart
              layout="horizontal"
              yAxis={[{ scaleType: 'band', data: COST_PARTS.map((part) => part.label), width: 92 }]}
              xAxis={[{ valueFormatter: (value: number) => formatCompact(value) }]}
              series={compared.map((item) => ({
                data: COST_PARTS.map((part) => item.stats.costParts[part.key]),
                label: item.name,
                color: item.color,
                valueFormatter: (value: number | null) => `${formatDecimal(value, 0)} lei/ha`,
              }))}
              borderRadius={4}
              grid={{ vertical: true }}
              height={320}
              slotProps={{
                legend: {
                  position: { vertical: 'bottom', horizontal: 'center' },
                  direction: 'horizontal',
                },
              }}
              margin={{ left: 0, right: 24, top: 8 }}
            />
          </ChartCard>
        </Grid>
      </Grid>
    </Stack>
  )
}
