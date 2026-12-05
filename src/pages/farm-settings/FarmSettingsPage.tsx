import { useState, type ReactNode } from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  FormControlLabel,
  InputAdornment,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import {
  AccessTimeOutlined,
  AgricultureOutlined,
  MapOutlined,
  WbSunnyOutlined,
} from '@mui/icons-material'
import type { FarmSettings, FarmSettingsPayload, LocationSource } from '../../api/settings.api'
import { useFarmSettings, useUpdateFarmSettings } from '../../hooks/useFarmSettings'
import { getApiErrorMessage } from '../../utils/getApiErrorMessage'
import { formatDateTime } from '../../utils/dateFormat'
import PlaceSearchField from './components/PlaceSearchField'
import MapCenterPicker, { type MapView } from './components/MapCenterPicker'

type Draft = {
  farmName: string
  weatherMode: 'fields' | 'place'
  weatherName: string
  /** „lat, lng”, cum se copiază din Google Maps */
  weatherCoords: string
  mapMode: 'auto' | 'manual'
  mapView: MapView
  workDayStart: string
  workHours: string
}

const sourceLabels: Record<LocationSource, string> = {
  settings: 'aleasă aici',
  fields: 'centrul terenurilor',
  default: 'implicit, nu există terenuri desenate',
}

function formatCoords(lat: number, lng: number) {
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`
}

/** „45.9075, 28.1944” sau „45,9075 28,1944” → [lat, lng]; null dacă nu se poate citi. */
function parseCoords(value: string): [number, number] | null {
  const numbers = value.match(/-?\d+(?:[.,]\d+)?/g)
  if (!numbers || numbers.length !== 2) return null
  const [lat, lng] = numbers.map((n) => Number(n.replace(',', '.')))
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null
  return [lat, lng]
}

function toDraft(settings: FarmSettings): Draft {
  const hasWeather = settings.weather_latitude != null && settings.weather_longitude != null
  const hasMap = settings.map_center_latitude != null && settings.map_center_longitude != null
  return {
    farmName: settings.farm_name,
    weatherMode: hasWeather ? 'place' : 'fields',
    weatherName: settings.weather_location_name ?? '',
    weatherCoords: hasWeather
      ? formatCoords(settings.weather_latitude as number, settings.weather_longitude as number)
      : '',
    mapMode: hasMap ? 'manual' : 'auto',
    mapView: {
      center: [settings.map_center.latitude, settings.map_center.longitude],
      zoom: settings.map_center.zoom ?? 13,
    },
    workDayStart: settings.work_day_start,
    workHours: String(settings.work_hours_per_day),
  }
}

function toPayload(draft: Draft): FarmSettingsPayload | string {
  const coords = draft.weatherMode === 'place' ? parseCoords(draft.weatherCoords) : null
  if (draft.weatherMode === 'place' && !coords) {
    return 'Alege localitatea din căutare sau scrie coordonatele ca „45.9075, 28.1944”.'
  }
  const hours = Number(draft.workHours.replace(',', '.'))
  const manualMap = draft.mapMode === 'manual'
  return {
    farm_name: draft.farmName,
    weather_location_name: coords ? draft.weatherName.trim() || null : null,
    weather_latitude: coords ? coords[0] : null,
    weather_longitude: coords ? coords[1] : null,
    map_center_latitude: manualMap ? draft.mapView.center[0] : null,
    map_center_longitude: manualMap ? draft.mapView.center[1] : null,
    map_zoom: manualMap ? draft.mapView.zoom : null,
    work_day_start: draft.workDayStart,
    work_hours_per_day: Number.isFinite(hours) ? hours : 0,
  }
}

function Section({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <Card>
      <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 0.5 }}>
          {icon}
          <Typography variant="h6" sx={{ fontWeight: 600 }}>
            {title}
          </Typography>
        </Stack>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
          {description}
        </Typography>
        {children}
      </CardContent>
    </Card>
  )
}

function EffectiveNote({ children }: { children: ReactNode }) {
  return (
    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
      {children}
    </Typography>
  )
}

export default function FarmSettingsPage() {
  const { data: settings, isPending, isError } = useFarmSettings()

  if (isPending) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    )
  }
  if (isError || !settings) {
    return (
      <Box sx={{ p: { xs: 2, md: 4 } }}>
        <Alert severity="error">Setările fermei nu au putut fi încărcate.</Alert>
      </Box>
    )
  }
  return <FarmSettingsForm settings={settings} />
}

function FarmSettingsForm({ settings }: { settings: FarmSettings }) {
  const update = useUpdateFarmSettings()
  const [draft, setDraft] = useState<Draft>(() => toDraft(settings))
  const [formError, setFormError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const change = (patch: Partial<Draft>) => {
    setDraft((current) => ({ ...current, ...patch }))
    setSaved(false)
  }

  const save = () => {
    const payload = toPayload(draft)
    if (typeof payload === 'string') {
      setFormError(payload)
      return
    }
    setFormError(null)
    update.mutate(payload, {
      onSuccess: (next) => {
        setDraft(toDraft(next))
        setSaved(true)
      },
      onError: (error) =>
        setFormError(getApiErrorMessage(error, 'Setările nu au putut fi salvate')),
    })
  }

  // „Automat” arată centrul calculat de server; după salvare, cel al terenurilor.
  const mapView: MapView =
    draft.mapMode === 'manual'
      ? draft.mapView
      : {
          center: [settings.map_center.latitude, settings.map_center.longitude],
          zoom: settings.map_center.zoom ?? 13,
        }

  return (
    <Box sx={{ p: { xs: 2, md: 4 }, maxWidth: 860, mx: 'auto' }}>
      <Box sx={{ mb: 3 }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>
          Setări fermă
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Numele fermei, locul pentru vreme, unde se deschid hărțile și ziua de lucru obișnuită.
        </Typography>
      </Box>

      <Stack spacing={2.5}>
        <Section
          icon={<AgricultureOutlined color="action" />}
          title="Ferma"
          description="Apare în meniu, sub logo."
        >
          <TextField
            label="Numele fermei"
            value={draft.farmName}
            onChange={(event) => change({ farmName: event.target.value })}
            slotProps={{ htmlInput: { maxLength: 100 } }}
            fullWidth
            required
          />
        </Section>

        <Section
          icon={<WbSunnyOutlined color="action" />}
          title="Vremea din meniu"
          description="Locul pentru care se arată vremea de acum în meniul din stânga. Harta meteo arată în continuare fiecare teren."
        >
          <RadioGroup
            value={draft.weatherMode}
            onChange={(event) =>
              change({ weatherMode: event.target.value as Draft['weatherMode'] })
            }
          >
            <FormControlLabel
              value="fields"
              control={<Radio />}
              label="Centrul terenurilor (se mută singur când adaugi terenuri)"
            />
            <FormControlLabel value="place" control={<Radio />} label="O localitate aleasă" />
          </RadioGroup>

          {draft.weatherMode === 'place' && (
            <Stack spacing={2} sx={{ mt: 1.5, pl: { sm: 4 } }}>
              <PlaceSearchField
                onSelect={(place) =>
                  change({
                    weatherName: place.name,
                    weatherCoords: formatCoords(place.latitude, place.longitude),
                  })
                }
              />
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField
                  label="Numele afișat"
                  value={draft.weatherName}
                  onChange={(event) => change({ weatherName: event.target.value })}
                  slotProps={{ htmlInput: { maxLength: 100 } }}
                  sx={{ flex: 1 }}
                />
                <TextField
                  label="Coordonate (lat, lng)"
                  value={draft.weatherCoords}
                  onChange={(event) => change({ weatherCoords: event.target.value })}
                  placeholder="45.90750, 28.19444"
                  helperText="Din căutare sau copiate din Google Maps"
                  sx={{ flex: 1 }}
                />
              </Stack>
            </Stack>
          )}

          <EffectiveNote>
            Acum: {settings.weather.name} (
            {formatCoords(settings.weather.latitude, settings.weather.longitude)}),{' '}
            {sourceLabels[settings.weather.source]}.
          </EffectiveNote>
        </Section>

        <Section
          icon={<MapOutlined color="action" />}
          title="Centrul hărților"
          description="Unde se deschid hărțile când nu au terenuri de arătat, de exemplu la desenarea primului teren."
        >
          <RadioGroup
            row
            value={draft.mapMode}
            onChange={(event) => {
              const mapMode = event.target.value as Draft['mapMode']
              change(mapMode === 'manual' ? { mapMode, mapView } : { mapMode })
            }}
            sx={{ mb: 1.5 }}
          >
            <FormControlLabel value="auto" control={<Radio />} label="Automat" />
            <FormControlLabel value="manual" control={<Radio />} label="Ales pe hartă" />
          </RadioGroup>

          <MapCenterPicker
            value={mapView}
            editable={draft.mapMode === 'manual'}
            onChange={(view) => change({ mapView: view })}
          />

          <EffectiveNote>
            {draft.mapMode === 'manual'
              ? `Click pe hartă mută centrul; zoomul de acum (${mapView.zoom}) devine zoomul implicit.`
              : `Acum: ${formatCoords(settings.map_center.latitude, settings.map_center.longitude)}, ${sourceLabels[settings.map_center.source]}.`}
          </EffectiveNote>
        </Section>

        <Section
          icon={<AccessTimeOutlined color="action" />}
          title="Program de lucru"
          description="Ziua de lucru obișnuită a operatorilor. O lucrare care durează mai mult de atât se întinde pe mai multe zile."
        >
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              label="Începe la"
              type="time"
              value={draft.workDayStart}
              onChange={(event) => change({ workDayStart: event.target.value })}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { step: 900 } }}
              sx={{ width: { sm: 180 } }}
            />
            <TextField
              label="Ore pe zi"
              type="number"
              value={draft.workHours}
              onChange={(event) => change({ workHours: event.target.value })}
              slotProps={{
                htmlInput: { min: 1, max: 24, step: 0.5 },
                input: { endAdornment: <InputAdornment position="end">h</InputAdornment> },
              }}
              sx={{ width: { sm: 180 } }}
            />
          </Stack>
        </Section>

        {formError && <Alert severity="error">{formError}</Alert>}
        {saved && <Alert severity="success">Setările au fost salvate.</Alert>}

        <Stack
          direction={{ xs: 'column-reverse', sm: 'row' }}
          sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, gap: 1.5 }}
        >
          <Typography variant="caption" color="text.secondary">
            {settings.updated_by_name
              ? `Modificat ultima dată pe ${formatDateTime(settings.updated_at)}, de ${settings.updated_by_name}.`
              : 'Valorile implicite, nemodificate încă.'}
          </Typography>
          <Stack direction="row" spacing={1}>
            <Button
              variant="text"
              onClick={() => {
                setDraft(toDraft(settings))
                setFormError(null)
                setSaved(false)
              }}
              disabled={update.isPending}
            >
              Renunță
            </Button>
            <Button
              variant="contained"
              onClick={save}
              disabled={update.isPending || !draft.farmName.trim()}
              startIcon={update.isPending ? <CircularProgress size={16} /> : undefined}
            >
              Salvează
            </Button>
          </Stack>
        </Stack>
      </Stack>
    </Box>
  )
}
