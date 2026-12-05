import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Box, Typography } from '@mui/material'
import type {
  GeoJSON as LeafletGeoJSON,
  Layer,
  LeafletMouseEvent,
  Path,
  PathOptions,
} from 'leaflet'
import type { Feature, FeatureCollection, Geometry } from 'geojson'
import { GeoJSON, MapContainer, TileLayer, useMap } from 'react-leaflet'
import type { MapFeature } from '../../../api/map.api'
import { escapeHtml } from '../mapStyles'
import { useMapDefaults } from '../../../hooks/useFarmSettings'

/** Proprietățile minime ale unui teren de pe hartă. */
export type ParcelProperties = { field_id: string; name: string }

export type ParcelTooltip = { title: string; lines: string[] }

type ParcelMapProps<P extends ParcelProperties> = {
  features: MapFeature<P>[]
  /** Stilul terenului; `selected` e terenul deschis în panoul lateral. */
  getStyle: (properties: P, selected: boolean) => PathOptions
  getTooltip: (properties: P) => ParcelTooltip
  selectedId: string | null
  onSelect: (properties: P) => void
  emptyText?: string
  height?: number | string
}

/**
 * Pune datele noi în strat și încadrează harta pe terenuri, doar când se schimbă setul lor (la
 * încărcare), nu la fiecare recolorare. Stă în interiorul hărții, ca să ruleze după ce harta și
 * stratul există.
 */
function SyncParcels<P>({
  layer,
  collection,
  boundsKey,
}: {
  layer: LeafletGeoJSON | null
  collection: FeatureCollection<Geometry, P>
  boundsKey: string
}) {
  const map = useMap()
  const fittedKeyRef = useRef('')
  useEffect(() => {
    if (!layer) return
    layer.clearLayers()
    layer.addData(collection)
    const bounds = layer.getBounds()
    if (boundsKey && boundsKey !== fittedKeyRef.current && bounds.isValid()) {
      map.fitBounds(bounds, { padding: [24, 24] })
      fittedKeyRef.current = boundsKey
    }
  }, [layer, collection, boundsKey, map])
  return null
}

function tooltipHtml({ title, lines }: ParcelTooltip) {
  const body = lines.map((line) => `<div>${escapeHtml(line)}</div>`).join('')
  return `<strong>${escapeHtml(title)}</strong>${body}`
}

/**
 * Harta comună a paginii /map: desenează terenurile din GeoJSON-ul primit de la API (fără
 * conversii), cu stilul, tooltip-ul și selecția date de tab. Datele noi (alt sezon sau o
 * actualizare viitoare pe WebSocket) înlocuiesc straturile fără să recreeze harta.
 */
export default function ParcelMap<P extends ParcelProperties>({
  features,
  getStyle,
  getTooltip,
  selectedId,
  onSelect,
  emptyText = 'Nu există terenuri cu contur pe hartă.',
  height = 560,
}: ParcelMapProps<P>) {
  const mapDefaults = useMapDefaults()
  const layerRef = useRef<LeafletGeoJSON | null>(null)
  const [layer, setLayer] = useState<LeafletGeoJSON | null>(null)
  const attachLayer = useCallback((instance: LeafletGeoJSON | null) => {
    layerRef.current = instance
    setLayer(instance)
  }, [])
  // Leaflet păstrează funcțiile primite la creare; prin ref-uri folosesc mereu varianta curentă.
  const styleRef = useRef(getStyle)
  const tooltipRef = useRef(getTooltip)
  const selectRef = useRef(onSelect)
  const selectedRef = useRef(selectedId)
  useEffect(() => {
    styleRef.current = getStyle
    tooltipRef.current = getTooltip
    selectRef.current = onSelect
    selectedRef.current = selectedId
  })

  const collection = useMemo(
    () => ({ type: 'FeatureCollection', features }) as unknown as FeatureCollection<Geometry, P>,
    [features]
  )
  const boundsKey = useMemo(() => features.map((f) => f.properties.field_id).join(','), [features])

  const styleFor = (feature?: Feature<Geometry, P>) =>
    feature
      ? styleRef.current(feature.properties, feature.properties.field_id === selectedRef.current)
      : {}

  const bindFeature = (feature: Feature<Geometry, P>, layer: Layer) => {
    layer.bindTooltip(tooltipHtml(tooltipRef.current(feature.properties)), { sticky: true })
    layer.on({
      click: () => selectRef.current(feature.properties),
      mouseover: (event: LeafletMouseEvent) => {
        const path = event.target as Path
        const base = styleFor(feature)
        path.setStyle({
          weight: (base.weight ?? 2) + 1.5,
          fillOpacity: Math.min((base.fillOpacity ?? 0.6) + 0.15, 0.9),
        })
        path.bringToFront()
      },
      mouseout: (event: LeafletMouseEvent) => layerRef.current?.resetStyle(event.target as Path),
    })
  }

  // stil sau selecție nouă: doar se recolorează
  useEffect(() => {
    layerRef.current?.setStyle((feature) => styleFor(feature as Feature<Geometry, P>))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [getStyle, selectedId])

  return (
    <Box sx={{ position: 'relative', height, borderRadius: 2, overflow: 'hidden' }}>
      <MapContainer
        center={mapDefaults.center}
        zoom={11}
        scrollWheelZoom
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <GeoJSON ref={attachLayer} data={collection} style={styleFor} onEachFeature={bindFeature} />
        <SyncParcels layer={layer} collection={collection} boundsKey={boundsKey} />
      </MapContainer>
      {features.length === 0 && (
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            bgcolor: 'rgba(255,255,255,0.7)',
            zIndex: 500,
            pointerEvents: 'none',
          }}
        >
          <Typography sx={{ color: 'text.secondary', fontSize: '0.9rem' }}>{emptyText}</Typography>
        </Box>
      )}
    </Box>
  )
}
