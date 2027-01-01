import { useMemo } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  AddOutlined,
  ArrowBackOutlined,
  EditOutlined,
  LandscapeOutlined,
} from '@mui/icons-material'
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  Paper,
  Stack,
  Tab,
  Tabs,
  Tooltip,
  Typography,
} from '@mui/material'
import type { PathOptions } from 'leaflet'
import dayjs from 'dayjs'
import type { MapFeature } from '../../api/map.api'
import { useField } from '../../hooks/useFields'
import { useFieldCrops } from '../../hooks/useCrops'
import { useFieldOperationStatusCounts } from '../../hooks/useFieldOperations'
import { useHasPermission } from '../../hooks/usePermissions'
import { useWeatherForecast } from '../../hooks/useWeather'
import ForecastDays from '../../components/ForecastDays'
import ParcelMap, { type ParcelProperties } from '../map/components/ParcelMap'
import CropsTab from '../reports/tabs/CropsTab'
import WeatherTab from '../reports/tabs/WeatherTab'
import { cropWithVariety } from '../crops/components/cropFormat'
import FieldCropsSection from './detail/FieldCropsSection'
import FieldOperationsSection from './detail/FieldOperationsSection'

const FIELD_STYLE: PathOptions = {
  color: '#1a5c38',
  fillColor: '#1a5c38',
  fillOpacity: 0.25,
  weight: 2,
}

type TabValue = 'operations' | 'crops' | 'costs' | 'weather'

const area = (value: number | null | undefined) =>
  value == null ? '-' : `${value.toLocaleString('ro-RO', { maximumFractionDigits: 2 })} ha`

/**
 * Pagina terenului (T48): harta, cultura curentă, prognoza și, pe taburi, lucrările, culturile
 * pe sezoane, costurile pe sezon și istoricul meteo salvat.
 */
export default function FieldDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const canWriteFields = useHasPermission('fields:write')
  const canWriteOperations = useHasPermission('field_operations:write')
  const canReadReports = useHasPermission('reports:read')
  const canReadOperations = useHasPermission('field_operations:read')
  const canReadCrops = useHasPermission('crops:read')

  const { data: field, isPending, isError } = useField(id)
  const { data: crops, isPending: cropsPending } = useFieldCrops({ field_id: id }, canReadCrops)
  const countFilters = useMemo(() => ({ field_id: id }), [id])
  const { data: counts } = useFieldOperationStatusCounts(countFilters, canReadOperations)
  const { data: forecast } = useWeatherForecast()

  const tabs: { value: TabValue; label: string }[] = [
    ...(canReadOperations ? [{ value: 'operations' as const, label: 'Lucrări' }] : []),
    ...(canReadCrops ? [{ value: 'crops' as const, label: 'Culturi' }] : []),
    ...(canReadReports
      ? [
          { value: 'costs' as const, label: 'Costuri' },
          { value: 'weather' as const, label: 'Meteo' },
        ]
      : []),
  ]
  const tabParam = searchParams.get('tab') as TabValue | null
  const tab = tabs.some((t) => t.value === tabParam) ? tabParam! : tabs[0]?.value
  const setTab = (value: TabValue) => {
    // sezonul ales la Costuri ține doar de tabul acela
    const next = new URLSearchParams()
    if (value !== tabs[0]?.value) next.set('tab', value)
    setSearchParams(next, { replace: true })
  }

  const openCrop = crops?.find((crop) => crop.status === 'open')
  const features = useMemo<MapFeature<ParcelProperties>[]>(
    () =>
      field?.geometry && field.geometry.coordinates[0]?.length > 0
        ? [
            {
              type: 'Feature',
              geometry: field.geometry,
              properties: { field_id: field.id, name: field.name },
            },
          ]
        : [],
    [field]
  )
  const weatherFilters = useMemo(
    () => ({
      field_id: id,
      from: dayjs().subtract(30, 'day').format('YYYY-MM-DD'),
      to: dayjs().format('YYYY-MM-DD'),
    }),
    [id]
  )

  if (isPending) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress size={28} aria-label="Se încarcă terenul" />
      </Box>
    )
  }
  if (isError || !field || !id) {
    return (
      <Box sx={{ p: 4 }}>
        <Typography sx={{ mb: 2 }}>Terenul nu a fost găsit sau a fost șters.</Typography>
        <Button startIcon={<ArrowBackOutlined />} onClick={() => navigate('/fields')}>
          Înapoi la terenuri
        </Button>
      </Box>
    )
  }

  const active = (counts?.planned ?? 0) + (counts?.in_progress ?? 0)

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, width: '100%', maxWidth: 1400, mx: 'auto' }}>
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        spacing={2}
        sx={{ alignItems: { xs: 'stretch', md: 'center' }, justifyContent: 'space-between', mb: 2 }}
      >
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', minWidth: 0 }}>
          <Tooltip title="Înapoi la terenuri">
            <IconButton onClick={() => navigate('/fields')} aria-label="Înapoi la terenuri">
              <ArrowBackOutlined />
            </IconButton>
          </Tooltip>
          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <LandscapeOutlined sx={{ color: '#1a5c38' }} />
              <Typography
                component="h1"
                sx={{ fontSize: '1.45rem', fontWeight: 700, color: '#0d1f17' }}
              >
                {field.name}
              </Typography>
            </Stack>
            <Stack direction="row" spacing={1} sx={{ mt: 0.75, flexWrap: 'wrap', rowGap: 0.75 }}>
              <Chip size="small" label={area(field.area_ha)} />
              {field.cadastral_number && (
                <Chip
                  size="small"
                  variant="outlined"
                  label={`Cadastral ${field.cadastral_number}`}
                />
              )}
              {canReadCrops && (
                <Chip
                  size="small"
                  color={openCrop ? 'success' : 'default'}
                  label={
                    openCrop
                      ? `${cropWithVariety(openCrop)} · ${openCrop.season_name}`
                      : 'Fără cultură deschisă'
                  }
                />
              )}
            </Stack>
          </Box>
        </Stack>
        <Stack direction="row" spacing={1}>
          {canWriteFields && (
            <Button
              variant="outlined"
              startIcon={<EditOutlined />}
              onClick={() => navigate(`/fields/${field.id}/edit`)}
            >
              Editează
            </Button>
          )}
          {canWriteOperations && (
            <Button
              variant="contained"
              startIcon={<AddOutlined />}
              onClick={() =>
                navigate(
                  `/field-operations/new?${new URLSearchParams({ field_id: field.id, return: `/fields/${field.id}` })}`
                )
              }
            >
              Lucrare nouă
            </Button>
          )}
        </Stack>
      </Stack>

      <Stack direction={{ xs: 'column', lg: 'row' }} spacing={2} sx={{ mb: 2 }}>
        <Paper variant="outlined" sx={{ flex: 3, overflow: 'hidden', minHeight: 300 }}>
          <ParcelMap
            features={features}
            getStyle={() => FIELD_STYLE}
            getTooltip={(properties) => ({ title: properties.name, lines: [area(field.area_ha)] })}
            selectedId={null}
            onSelect={() => undefined}
            emptyText="Terenul nu are încă un contur pe hartă."
            height={300}
          />
        </Paper>
        <Paper variant="outlined" sx={{ flex: 2, p: 2, minWidth: 0 }}>
          <Stack spacing={1.5}>
            <Stack direction="row" spacing={3}>
              {canReadOperations && (
                <>
                  <Box>
                    <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      Lucrări active
                    </Typography>
                    <Typography sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{active}</Typography>
                  </Box>
                  <Box>
                    <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      Finalizate
                    </Typography>
                    <Typography sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                      {counts?.completed ?? 0}
                    </Typography>
                  </Box>
                </>
              )}
              {canReadCrops && (
                <Box>
                  <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    Culturi
                  </Typography>
                  <Typography sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                    {crops?.length ?? 0}
                  </Typography>
                </Box>
              )}
            </Stack>
            <Box>
              <Typography sx={{ fontSize: '0.8rem', fontWeight: 600, mb: 0.75 }}>
                Prognoza pe 7 zile {forecast ? `· ${forecast.location}` : ''}
              </Typography>
              {forecast ? (
                <ForecastDays days={forecast.days.slice(0, 7)} dense wrap />
              ) : (
                <Typography sx={{ fontSize: '0.8rem', color: 'text.secondary' }}>
                  Prognoza nu e disponibilă acum.
                </Typography>
              )}
            </Box>
          </Stack>
        </Paper>
      </Stack>

      {tabs.length > 0 && (
        <Paper variant="outlined">
          <Tabs
            value={tab}
            onChange={(_, value: TabValue) => setTab(value)}
            variant="scrollable"
            allowScrollButtonsMobile
            sx={{ borderBottom: '1px solid', borderColor: 'divider', px: 1 }}
          >
            {tabs.map((t) => (
              <Tab key={t.value} value={t.value} label={t.label} />
            ))}
          </Tabs>
          <Box sx={{ p: tab === 'operations' ? 0 : 2 }}>
            {tab === 'operations' && (
              <FieldOperationsSection fieldId={field.id} canWrite={canWriteOperations} />
            )}
            {tab === 'crops' && <FieldCropsSection items={crops ?? []} isLoading={cropsPending} />}
            {tab === 'costs' && <CropsTab filters={{ field_id: field.id }} />}
            {tab === 'weather' && <WeatherTab filters={weatherFilters} />}
          </Box>
        </Paper>
      )}
    </Box>
  )
}
