import { Fragment, useState } from 'react'
import { Box, Stack, Typography } from '@mui/material'
import { divIcon } from 'leaflet'
import { CircleMarker, Marker, Polygon, Popup, Tooltip, useMapEvents } from 'react-leaflet'
import type { CurrentWeather } from '../../../api/weather.api'
import { FIELD_POLYGON_COLOR, WEATHER_ICON_SYMBOLS } from '../constants/weather.constants'
import {
  formatArea,
  formatMetric,
  formatObservedAt,
  getFieldLayerColor,
  getLayerValue,
  windDirectionLabel,
} from '../weather.helpers'
import type { MapField, WeatherLayer } from '../types/weather.types'

/** Până la acest zoom inclusiv, terenurile sunt prea mici: fiecare primește un punct colorat. */
export const DOT_MAX_ZOOM = 11

type WeatherFieldsLayerProps = {
  activeLayer: WeatherLayer
  fieldWeatherById: Map<string, CurrentWeather>
  fields: MapField[]
  radarEnabled: boolean
}

function MetricLine({ label, value }: { label: string; value: string }) {
  return (
    <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 2 }}>
      <Typography sx={{ fontSize: '0.76rem', color: 'text.secondary' }}>{label}</Typography>
      <Typography sx={{ fontSize: '0.76rem', fontWeight: 700 }}>{value}</Typography>
    </Stack>
  )
}

function FieldPopup({ field, fieldWeather }: { field: MapField; fieldWeather?: CurrentWeather }) {
  return (
    <Popup>
      <Stack spacing={0.75} sx={{ minWidth: 190 }}>
        <Typography sx={{ fontWeight: 700 }}>{field.name}</Typography>
        <Typography sx={{ fontSize: '0.82rem' }}>{formatArea(field.areaHa)}</Typography>
        {field.cadastralNumber && (
          <Typography sx={{ fontSize: '0.82rem' }}>Cadastral: {field.cadastralNumber}</Typography>
        )}
        <Box sx={{ pt: 0.5, borderTop: '1px solid #e0e6e2' }}>
          <Typography sx={{ fontSize: '0.82rem', fontWeight: 700 }}>
            {fieldWeather
              ? `${WEATHER_ICON_SYMBOLS[fieldWeather.icon]} ${fieldWeather.temperature_c}°C • ${fieldWeather.condition}`
              : 'Meteo indisponibil'}
          </Typography>
          {fieldWeather && (
            <Stack spacing={0.35} sx={{ mt: 0.75 }}>
              <MetricLine
                label="Umiditate"
                value={formatMetric(fieldWeather.humidity_percent, '%')}
              />
              <MetricLine
                label="Vânt"
                value={`${formatMetric(fieldWeather.wind_speed_kmh, ' km/h')} ${windDirectionLabel(fieldWeather.wind_direction_deg)}`}
              />
              <MetricLine
                label="Precipitații"
                value={formatMetric(fieldWeather.precipitation_mm, ' mm')}
              />
              <MetricLine
                label="Nori"
                value={formatMetric(fieldWeather.cloud_cover_percent, '%')}
              />
              <Typography sx={{ fontSize: '0.72rem', color: 'text.secondary', pt: 0.25 }}>
                {fieldWeather.source} • {formatObservedAt(fieldWeather.observed_at)}
              </Typography>
            </Stack>
          )}
        </Box>
      </Stack>
    </Popup>
  )
}

/** Numele terenului și valoarea stratului, la hover (React escapează textul). */
function FieldTooltip({ name, value }: { name: string; value: string }) {
  return (
    <Tooltip sticky>
      <strong>{name}</strong>
      {value && ` • ${value}`}
    </Tooltip>
  )
}

function windIcon(directionDeg: number | undefined) {
  return divIcon({
    className: 'weather-wind-marker',
    html: `<div style="transform: translate(-50%, -50%) rotate(${directionDeg ?? 0}deg); color: #0d1f17; font-size: 18px; font-weight: 900; line-height: 1; text-shadow: 0 0 3px #fff, 0 0 3px #fff;">↑</div>`,
    iconSize: [1, 1],
    iconAnchor: [0, 0],
  })
}

export function WeatherFieldsLayer({
  activeLayer,
  fieldWeatherById,
  fields,
  radarEnabled,
}: WeatherFieldsLayerProps) {
  const map = useMapEvents({ zoomend: () => setZoom(map.getZoom()) })
  const [zoom, setZoom] = useState(() => map.getZoom())
  const lowZoom = zoom <= DOT_MAX_ZOOM

  return fields.map((field) => {
    if (field.points.length === 0) return null
    const fieldWeather = fieldWeatherById.get(field.id)
    const layerColor = radarEnabled ? null : getFieldLayerColor(activeLayer, fieldWeather)
    const color = layerColor ?? FIELD_POLYGON_COLOR
    const value = fieldWeather ? getLayerValue(activeLayer, fieldWeather) : ''
    const showWind = !radarEnabled && activeLayer === 'wind' && fieldWeather
    const showDot = !radarEnabled && lowZoom && !showWind

    return (
      <Fragment key={field.id}>
        <Polygon
          positions={field.points}
          pathOptions={{
            color,
            fillColor: color,
            fillOpacity: layerColor ? 0.55 : 0.22,
            weight: 2,
          }}
        >
          <FieldTooltip name={field.name} value={value} />
          <FieldPopup field={field} fieldWeather={fieldWeather} />
        </Polygon>
        {showDot && (
          <CircleMarker
            center={field.center}
            radius={5}
            pathOptions={{ color: '#fff', weight: 1.5, fillColor: color, fillOpacity: 0.95 }}
          >
            <FieldTooltip name={field.name} value={value} />
            <FieldPopup field={field} fieldWeather={fieldWeather} />
          </CircleMarker>
        )}
        {showWind && (
          <Marker
            position={field.center}
            icon={windIcon(fieldWeather.wind_direction_deg)}
            interactive={false}
          />
        )}
      </Fragment>
    )
  })
}
