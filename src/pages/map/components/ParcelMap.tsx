import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Box, Button, Typography } from '@mui/material'
import { ZoomOutMapOutlined } from '@mui/icons-material'
import {
  DomEvent,
  geoJSON,
  type GeoJSON as LeafletGeoJSON,
  type Layer,
  type LeafletMouseEvent,
  type Path,
  type PathOptions,
} from 'leaflet'
import type { Feature, FeatureCollection, Geometry } from 'geojson'
import { GeoJSON, MapContainer, TileLayer, useMap } from 'react-leaflet'
import type { MapFeature } from '../../../api/map.api'
import { escapeHtml } from '../mapStyles'
import { mainGroupBounds } from '../mapBounds'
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
  /** Înălțimea; acceptă și valori pe breakpoint-uri (`{ xs: 360, md: 'calc(...)' }`). */
  height?: number | string | Record<string, number | string>
  /** Butonul „Toate terenurile”, care încadrează și terenurile departe de fermă (T47). */
  fitAllButton?: boolean
}

const FIT_PADDING: [number, number] = [24, 24]

/**
 * Pune datele noi în strat și încadrează harta pe grupul principal de terenuri, doar când se
 * schimbă setul lor (la încărcare), nu la fiecare recolorare. Stă în interiorul hărții, ca să
 * ruleze după ce harta și stratul există.
 */
function SyncParcels<P>({
  layer,
  collection,
  boundsKey,
  fitAllButton,
}: {
  layer: LeafletGeoJSON | null
  collection: FeatureCollection<Geometry, P>
  boundsKey: string
  fitAllButton: boolean
}) {
  const map = useMap()
  const fittedKeyRef = useRef('')
  // cadrele se calculează din date, nu din strat: grupul principal și toate terenurile
  const frames = useMemo(
    () =>
      mainGroupBounds(
        collection.features.map((feature) => geoJSON(feature as Feature).getBounds())
      ),
    [collection]
  )
  // „toate” e ales pentru setul curent de terenuri; un set nou pornește din nou de la fermă
  const [allShownFor, setAllShownFor] = useState<string | null>(null)
  const showingAll = allShownFor === boundsKey
  useEffect(() => {
    if (!layer) return
    layer.clearLayers()
    layer.addData(collection)
    if (!boundsKey || boundsKey === fittedKeyRef.current || !frames.main) return
    map.fitBounds(frames.main, { padding: FIT_PADDING })
    fittedKeyRef.current = boundsKey
  }, [layer, collection, boundsKey, map, frames])

  // clicurile și tragerea pe buton nu ajung la hartă
  const stopMapEvents = useCallback((element: HTMLElement | null) => {
    if (element) {
      DomEvent.disableClickPropagation(element)
      DomEvent.disableScrollPropagation(element)
    }
  }, [])

  const { main, all, outside } = frames
  if (!fitAllButton || !main || !all) return null
  // cu terenuri departe de fermă, butonul comută între toate și grupul principal
  const backToFarm = showingAll && outside > 0
  return (
    <Box ref={stopMapEvents} sx={{ position: 'absolute', top: 10, right: 10, zIndex: 1000 }}>
      <Button
        size="small"
        variant="contained"
        color="inherit"
        startIcon={<ZoomOutMapOutlined fontSize="small" />}
        onClick={() => {
          map.fitBounds(backToFarm ? main : all, { padding: FIT_PADDING })
          setAllShownFor(backToFarm ? null : boundsKey)
        }}
        sx={{ bgcolor: 'background.paper', boxShadow: 2, textTransform: 'none' }}
      >
        {backToFarm ? 'Înapoi la fermă' : 'Toate terenurile'}
      </Button>
    </Box>
  )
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
  fitAllButton = false,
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
        <SyncParcels
          layer={layer}
          collection={collection}
          boundsKey={boundsKey}
          fitAllButton={fitAllButton}
        />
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
