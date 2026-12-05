import { useEffect } from 'react'
import { Box } from '@mui/material'
import { CircleMarker, MapContainer, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import type { LatLngTuple } from 'leaflet'

export type MapView = { center: LatLngTuple; zoom: number }

function ClickAndZoom({
  enabled,
  value,
  onChange,
}: {
  enabled: boolean
  value: MapView
  onChange: (view: MapView) => void
}) {
  const map = useMapEvents({
    click(event) {
      if (enabled) onChange({ center: [event.latlng.lat, event.latlng.lng], zoom: map.getZoom() })
    },
    zoomend() {
      if (enabled) onChange({ center: value.center, zoom: map.getZoom() })
    },
  })
  return null
}

/** Mută harta când centrul se schimbă din afara ei (ex. „Automat” → centrul terenurilor). */
function FollowView({ view }: { view: MapView }) {
  const map = useMap()
  const [lat, lng] = view.center
  useEffect(() => {
    map.setView([lat, lng], view.zoom)
  }, [map, lat, lng, view.zoom])
  return null
}

/** Hartă mică pe care un click alege centrul, iar zoomul curent devine zoomul implicit. */
export default function MapCenterPicker({
  value,
  editable,
  onChange,
}: {
  value: MapView
  editable: boolean
  onChange: (view: MapView) => void
}) {
  return (
    <Box
      sx={{
        borderRadius: 2,
        overflow: 'hidden',
        border: '1px solid',
        borderColor: 'divider',
        height: { xs: 260, sm: 320 },
        cursor: editable ? 'crosshair' : 'default',
        '& .leaflet-container': { cursor: 'inherit' },
      }}
    >
      <MapContainer
        center={value.center}
        zoom={value.zoom}
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FollowView view={value} />
        <ClickAndZoom enabled={editable} value={value} onChange={onChange} />
        <CircleMarker
          center={value.center}
          radius={8}
          pathOptions={{ color: '#0d6e4f', fillColor: '#10b981', fillOpacity: 0.8 }}
        />
      </MapContainer>
    </Box>
  )
}
