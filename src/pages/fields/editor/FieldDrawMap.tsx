import { useEffect, useMemo, useRef, useState } from 'react'
import { Box, Button } from '@mui/material'
import { CenterFocusStrongOutlined } from '@mui/icons-material'
import L, { type LatLngTuple, type LeafletMouseEvent } from 'leaflet'
import {
  LayersControl,
  MapContainer,
  Marker,
  Polygon,
  Polyline,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
} from 'react-leaflet'

const DRAW_COLOR = '#16a34a'
// galben, ca să nu se confunde cu granițele albe ale stratului de localități
const OTHER_FIELD_COLOR = '#facc15'
/** Cât se poate apropia harta; peste ultimul nivel cu imagini, tile-urile se măresc. */
const MAX_ZOOM = 21

const vertexIcon = (first: boolean) =>
  L.divIcon({
    className: '',
    iconSize: first ? [18, 18] : [14, 14],
    html: `<div style="width:100%;height:100%;box-sizing:border-box;border-radius:50%;background:#fff;border:3px solid ${DRAW_COLOR};box-shadow:0 0 0 1px rgba(0,0,0,.45);cursor:move"></div>`,
  })
const FIRST_VERTEX_ICON = vertexIcon(true)
const VERTEX_ICON = vertexIcon(false)
const MIDPOINT_ICON = L.divIcon({
  className: '',
  iconSize: [12, 12],
  html: `<div style="width:100%;height:100%;box-sizing:border-box;border-radius:50%;background:${DRAW_COLOR};opacity:.75;border:2px solid #fff;cursor:copy"></div>`,
})

function ClickToAdd({ enabled, onAdd }: { enabled: boolean; onAdd: (point: LatLngTuple) => void }) {
  useMapEvents({
    click(event: LeafletMouseEvent) {
      if (enabled) onAdd([event.latlng.lat, event.latlng.lng])
    },
  })
  return null
}

/**
 * Încadrează conturul o singură dată, la deschidere. Un teren nou pornește din centrul fermei
 * (Setări fermă), destul de aproape ca să se poată desena.
 */
function InitialView({
  points,
  fallback,
}: {
  points: LatLngTuple[]
  fallback: { center: LatLngTuple; zoom: number }
}) {
  const map = useMap()
  const done = useRef(false)
  useEffect(() => {
    if (done.current) return
    done.current = true
    if (points.length >= 2) map.fitBounds(points, { padding: [48, 48], maxZoom: 18 })
    else if (points.length === 1) map.setView(points[0], 18)
    else map.setView(fallback.center, Math.max(fallback.zoom, 15))
  }, [map, points, fallback])
  return null
}

/** Laturile mai scurte de atât pe ecran nu primesc punct de mijloc (ar acoperi colțurile). */
const MIN_EDGE_PX = 56

/**
 * Punctele de pe mijlocul laturilor: un clic sau o tragere adaugă acolo un colț nou. Apar doar pe
 * laturile destul de lungi pe ecran, deci tot mai multe pe măsură ce dai zoom.
 */
function Midpoints({
  points,
  onInsertPoint,
}: {
  points: LatLngTuple[]
  onInsertPoint: (index: number, point: LatLngTuple) => void
}) {
  const map = useMap()
  const [zoom, setZoom] = useState(() => map.getZoom())
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) })

  const midpoints = useMemo(() => {
    if (points.length < 2) return []
    const edges = points.length < 3 ? 1 : points.length
    const items: { index: number; point: LatLngTuple }[] = []
    for (let index = 0; index < edges; index += 1) {
      const from = points[index]
      const to = points[(index + 1) % points.length]
      const a = map.project(from, zoom)
      const b = map.project(to, zoom)
      if (a.distanceTo(b) < MIN_EDGE_PX) continue
      items.push({ index: index + 1, point: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2] })
    }
    return items
  }, [map, points, zoom])

  return (
    <>
      {midpoints.map(({ index, point }) => (
        <Marker
          key={`mid-${index}-${point[0]}-${point[1]}`}
          position={point}
          icon={MIDPOINT_ICON}
          draggable
          eventHandlers={{
            click: () => onInsertPoint(index, point),
            dragend: (event) => {
              const { lat, lng } = (event.target as L.Marker).getLatLng()
              onInsertPoint(index, [lat, lng])
            },
          }}
        >
          <Tooltip direction="top" offset={[0, -6]}>
            Clic sau trage: colț nou pe latură
          </Tooltip>
        </Marker>
      ))}
    </>
  )
}

export type FieldDrawMapProps = {
  points: LatLngTuple[]
  /** Contururile celorlalte terenuri, ca reper (nu se pot selecta). */
  otherFields: { id: string; name: string; points: LatLngTuple[] }[]
  readOnly?: boolean
  fallbackView: { center: LatLngTuple; zoom: number }
  onAddPoint: (point: LatLngTuple) => void
  onMovePoint: (index: number, point: LatLngTuple) => void
  onInsertPoint: (index: number, point: LatLngTuple) => void
  onRemovePoint: (index: number) => void
}

/**
 * Harta pe care se desenează conturul terenului: imagine din satelit (sau hartă), zoom până aproape
 * de nivelul parcelei, colțuri care se trag cu mouse-ul, puncte noi pe mijlocul laturilor și
 * celelalte terenuri ca reper.
 */
export default function FieldDrawMap({
  points,
  otherFields,
  readOnly = false,
  fallbackView,
  onAddPoint,
  onMovePoint,
  onInsertPoint,
  onRemovePoint,
}: FieldDrawMapProps) {
  // butonul stă în afara hărții, ca un clic pe el să nu adauge un punct
  const [map, setMap] = useState<L.Map | null>(null)
  return (
    <Box sx={{ position: 'relative', height: '100%', width: '100%' }}>
      <MapContainer
        ref={setMap}
        center={fallbackView.center}
        zoom={fallbackView.zoom}
        maxZoom={MAX_ZOOM}
        scrollWheelZoom
        doubleClickZoom={false}
        style={{ height: '100%', width: '100%', cursor: readOnly ? undefined : 'crosshair' }}
      >
        <LayersControl position="topright">
          <LayersControl.BaseLayer checked name="Satelit">
            <TileLayer
              attribution="Imagini &copy; Esri, Maxar, Earthstar Geographics"
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
              maxNativeZoom={18}
              maxZoom={MAX_ZOOM}
            />
          </LayersControl.BaseLayer>
          <LayersControl.BaseLayer name="Hartă">
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              maxNativeZoom={19}
              maxZoom={MAX_ZOOM}
            />
          </LayersControl.BaseLayer>
          <LayersControl.Overlay checked name="Localități și drumuri">
            <TileLayer
              url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
              maxNativeZoom={18}
              maxZoom={MAX_ZOOM}
            />
          </LayersControl.Overlay>
        </LayersControl>

        <InitialView points={points} fallback={fallbackView} />
        <ClickToAdd enabled={!readOnly} onAdd={onAddPoint} />

        {otherFields.map((field) => (
          <Polygon
            key={field.id}
            positions={field.points}
            interactive={false}
            pathOptions={{
              color: OTHER_FIELD_COLOR,
              weight: 2,
              dashArray: '6 4',
              fillOpacity: 0.1,
            }}
          />
        ))}

        {points.length === 2 && (
          <Polyline positions={points} pathOptions={{ color: DRAW_COLOR, weight: 3 }} />
        )}
        {points.length >= 3 && (
          <Polygon
            positions={points}
            interactive={false}
            pathOptions={{ color: DRAW_COLOR, weight: 3, fillOpacity: 0.2 }}
          />
        )}

        {!readOnly && <Midpoints points={points} onInsertPoint={onInsertPoint} />}

        {points.map((point, index) => (
          <Marker
            key={`v-${index}-${point[0]}-${point[1]}`}
            position={point}
            icon={index === 0 ? FIRST_VERTEX_ICON : VERTEX_ICON}
            draggable={!readOnly}
            interactive={!readOnly}
            eventHandlers={{
              dragend: (event) => {
                const { lat, lng } = (event.target as L.Marker).getLatLng()
                onMovePoint(index, [lat, lng])
              },
              contextmenu: (event) => {
                L.DomEvent.preventDefault(event.originalEvent)
                onRemovePoint(index)
              },
            }}
          >
            {!readOnly && (
              <Tooltip direction="top" offset={[0, -8]}>
                Punctul {index + 1}: trage ca să-l muți, clic dreapta ca să-l ștergi
              </Tooltip>
            )}
          </Marker>
        ))}
      </MapContainer>
      {map && points.length >= 2 && (
        <Button
          size="small"
          variant="contained"
          color="inherit"
          startIcon={<CenterFocusStrongOutlined />}
          onClick={() => map.fitBounds(points, { padding: [48, 48], maxZoom: 19 })}
          sx={{
            position: 'absolute',
            left: 12,
            bottom: 24,
            zIndex: 1000,
            bgcolor: 'background.paper',
            textTransform: 'none',
          }}
        >
          Încadrează conturul
        </Button>
      )}
    </Box>
  )
}
