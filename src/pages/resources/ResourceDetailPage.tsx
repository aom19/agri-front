import { useState, type ReactNode } from 'react'
import { Link as RouterLink, useParams } from 'react-router-dom'
import { AddOutlined, ArrowBackOutlined, EditOutlined } from '@mui/icons-material'
import {
  Alert,
  Box,
  Button,
  Card,
  CircularProgress,
  Grid,
  Stack,
  Tab,
  Tabs,
  Typography,
} from '@mui/material'
import { LineChart } from '@mui/x-charts/LineChart'
import type { Resource } from '../../api/resource.api'
import PeriodFilter from '../../components/stock/PeriodFilter'
import StockJournal from '../../components/stock/StockJournal'
import { LastPurchasePrice, StockLevel, StockStatusChip } from '../../components/stock/StockFigures'
import StockMovementFormDialog from '../../components/stock/StockMovementFormDialog'
import { useHasPermission } from '../../hooks/usePermissions'
import { useResource } from '../../hooks/useResources'
import { useResourceHistory } from '../../hooks/useStockMovements'
import { useUrlFilters } from '../../hooks/useUrlFilters'
import { resourceUnitLabel } from '../../schemas/resource.schema'
import { formatIsoDay, toIsoDate } from '../../utils/dateFormat'
import { resourceCategoryLabel } from '../../utils/resourceCategories'
import { formatLei, formatMoney, formatStockQuantity } from '../../utils/stockMovements'
import { historySeries } from '../../utils/stockHistory'
import ChartCard from '../reports/components/ChartCard'
import PlannedWorksTab from './components/PlannedWorksTab'
import ResourceFormDialog from './components/ResourceFormDialog'

const DETAIL_KEYS = ['tab', 'from', 'to'] as const

function Figure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Card sx={{ p: 2, height: '100%' }}>
      <Typography sx={{ fontSize: '0.78rem', color: 'text.secondary', mb: 0.5 }}>
        {label}
      </Typography>
      <Box sx={{ fontWeight: 700, fontSize: '1.15rem' }}>{children}</Box>
    </Card>
  )
}

function EvolutionTab({ resource, from, to }: { resource: Resource; from: string; to: string }) {
  const {
    data: history,
    isPending,
    isError,
  } = useResourceHistory(resource.id, from || undefined, to || undefined)
  const unit = resourceUnitLabel(resource.unit)
  if (isPending) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
        <CircularProgress size={26} />
      </Box>
    )
  }
  if (isError || !history)
    return <Alert severity="error">Nu am putut încărca evoluția stocului.</Alert>

  const today = toIsoDate(new Date())
  const rows = historySeries(history, from, to, today)
  const dates = rows.map((row) => new Date(`${row.day}T12:00:00`))
  const hasPrices = rows.some((row) => row.average != null && row.average > 0)
  const dayFormatter = (value: Date) => formatIsoDay(toIsoDate(value))
  const xAxis = [{ scaleType: 'time' as const, data: dates, valueFormatter: dayFormatter }]

  return (
    <Stack spacing={2}>
      {history.truncated && (
        <Alert severity="info">
          Perioada are foarte multe mișcări; graficul arată primele 2000. Alege o perioadă mai
          scurtă.
        </Alert>
      )}
      <ChartCard
        title="Stocul în timp"
        subtitle={`Cantitatea după fiecare mișcare (${unit})`}
        isEmpty={rows.length === 0}
        emptyText="Nu există mișcări în perioada aleasă."
      >
        <LineChart
          xAxis={xAxis}
          yAxis={[
            { min: 0, width: 72, valueFormatter: (value: number) => formatStockQuantity(value) },
          ]}
          series={[
            {
              data: rows.map((row) => row.quantity),
              label: `Stoc (${unit})`,
              curve: 'stepAfter',
              area: true,
              showMark: false,
              color: '#1a5c38',
              valueFormatter: (value) =>
                value == null ? '–' : `${formatStockQuantity(value)} ${unit}`,
            },
          ]}
          height={280}
          grid={{ horizontal: true }}
          hideLegend
        />
      </ChartCard>
      <ChartCard
        title="Prețul"
        subtitle="Prețul mediu ponderat și prețurile de cumpărare (lei / unitate)"
        isEmpty={!hasPrices}
        emptyText="Nu există prețuri în perioada aleasă."
      >
        <LineChart
          xAxis={xAxis}
          yAxis={[{ width: 60, valueFormatter: (value: number) => formatMoney(value) }]}
          series={[
            {
              data: rows.map((row) => row.average),
              label: 'Preț mediu',
              curve: 'stepAfter',
              showMark: false,
              color: '#2a78d6',
              valueFormatter: (value) => (value == null ? '–' : `${formatMoney(value)} lei`),
            },
            {
              data: rows.map((row) => row.purchase),
              label: 'Preț de cumpărare',
              showMark: true,
              color: '#eb6834',
              valueFormatter: (value) => (value == null ? '–' : `${formatMoney(value)} lei`),
            },
          ]}
          height={280}
          grid={{ horizontal: true }}
          slotProps={{ legend: { position: { vertical: 'bottom', horizontal: 'center' } } }}
        />
      </ChartCard>
    </Stack>
  )
}

/**
 * Pagina unei resurse: cifrele stocului, evoluția stocului și a prețului într-o perioadă și
 * jurnalul mișcărilor ei. De aici se înregistrează orice mișcare manuală.
 */
export default function ResourceDetailPage() {
  const { id } = useParams()
  const resourceId = Number(id)
  const { values, update } = useUrlFilters(DETAIL_KEYS)
  const tab = values.tab === 'movements' || values.tab === 'planned' ? values.tab : 'evolution'
  const canWrite = useHasPermission('resources:write')
  const {
    data: resource,
    isPending,
    isError,
  } = useResource(Number.isFinite(resourceId) ? resourceId : null)
  const [movementOpen, setMovementOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)

  if (isPending) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
        <CircularProgress size={28} />
      </Box>
    )
  }
  if (isError || !resource) {
    return (
      <Box sx={{ p: { xs: 2, md: 4 } }}>
        <Alert severity="error" sx={{ mb: 2 }}>
          Resursa nu există sau nu a putut fi încărcată.
        </Alert>
        <Button component={RouterLink} to="/resources" startIcon={<ArrowBackOutlined />}>
          Înapoi la stocuri
        </Button>
      </Box>
    )
  }

  const unit = resourceUnitLabel(resource.unit)
  return (
    <Box sx={{ p: { xs: 2, md: 4 } }}>
      <Button
        component={RouterLink}
        to="/resources"
        size="small"
        startIcon={<ArrowBackOutlined />}
        sx={{ mb: 1 }}
      >
        Stocuri
      </Button>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, mb: 2, gap: 1.5 }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <Typography variant="h5" sx={{ fontWeight: 700 }}>
              {resource.name}
            </Typography>
            <StockStatusChip resource={resource} />
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {resourceCategoryLabel(resource.category)} · unitate {unit}
            {resource.crop_variety_name
              ? ` · ${resource.crop_variety_crop} ${resource.crop_variety_name}`
              : ''}
            {resource.pre_harvest_days != null
              ? ` · zile de pauză până la recoltat: ${resource.pre_harvest_days}`
              : ''}
            {resource.notes ? ` · ${resource.notes}` : ''}
          </Typography>
        </Box>
        {canWrite && (
          <Stack direction="row" spacing={1} sx={{ flexShrink: 0 }}>
            <Button
              variant="outlined"
              startIcon={<EditOutlined />}
              onClick={() => setEditOpen(true)}
            >
              Editează
            </Button>
            <Button
              variant="contained"
              startIcon={<AddOutlined />}
              onClick={() => setMovementOpen(true)}
            >
              Mișcare nouă
            </Button>
          </Stack>
        )}
      </Stack>

      <Grid container spacing={1.5} sx={{ mb: 2.5 }}>
        <Grid size={{ xs: 6, sm: 4, lg: 2 }}>
          <Figure label="Stoc">
            <StockLevel resource={resource} />
          </Figure>
        </Grid>
        <Grid size={{ xs: 6, sm: 4, lg: 2 }}>
          <Figure label="Minim">
            {resource.minimum_quantity > 0
              ? `${formatStockQuantity(resource.minimum_quantity)} ${unit}`
              : 'neurmărit'}
          </Figure>
        </Grid>
        <Grid size={{ xs: 6, sm: 4, lg: 2 }}>
          <Figure label={`Preț mediu (lei / ${unit})`}>
            {resource.price_per_unit > 0 ? formatMoney(resource.price_per_unit) : '–'}
          </Figure>
        </Grid>
        <Grid size={{ xs: 6, sm: 4, lg: 2 }}>
          <Figure label="Ultimul preț achiziție">
            <LastPurchasePrice resource={resource} />
          </Figure>
        </Grid>
        <Grid size={{ xs: 6, sm: 4, lg: 2 }}>
          <Figure label="Valoare stoc">{formatLei(resource.stock_value)}</Figure>
        </Grid>
        <Grid size={{ xs: 6, sm: 4, lg: 2 }}>
          <Figure label="La lucrări în curs">
            {resource.in_progress_quantity > 0
              ? `${formatStockQuantity(resource.in_progress_quantity)} ${unit}`
              : '–'}
          </Figure>
        </Grid>
      </Grid>

      <Tabs
        value={tab}
        onChange={(_, next: string) => update({ tab: next === 'evolution' ? '' : next })}
        sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}
      >
        <Tab value="evolution" label="Evoluție" />
        <Tab value="movements" label="Mișcări" />
        <Tab value="planned" label="Necesar" />
      </Tabs>

      {tab === 'evolution' ? (
        <Stack spacing={2}>
          <Card sx={{ p: 2 }}>
            <PeriodFilter
              value={{ from: values.from, to: values.to }}
              onChange={(period) => update(period)}
              presets={['all', 'month', 'last_month', 'season']}
            />
          </Card>
          <EvolutionTab resource={resource} from={values.from} to={values.to} />
        </Stack>
      ) : tab === 'planned' ? (
        <PlannedWorksTab resourceId={resource.id} unit={unit} />
      ) : (
        <StockJournal resourceId={resource.id} />
      )}

      <StockMovementFormDialog
        resource={movementOpen ? resource : null}
        onClose={() => setMovementOpen(false)}
      />
      <ResourceFormDialog open={editOpen} resource={resource} onClose={() => setEditOpen(false)} />
    </Box>
  )
}
