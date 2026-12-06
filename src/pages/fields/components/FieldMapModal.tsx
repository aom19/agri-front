import { useMemo, useState } from 'react'
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material'
import type { PathOptions } from 'leaflet'
import type { GeoJSONPolygon } from '../../../api/fields.api'
import type { MapFeature } from '../../../api/map.api'
import ParcelMap, { type ParcelProperties } from '../../map/components/ParcelMap'
import { SELECTED_PARCEL_STYLE } from '../../map/mapStyles'

const FIELD_COLOR = '#8b5cf6'

/** Un teren de pus pe hartă: doar conturul și numele lui. */
export type MapField = {
  id: string
  name: string
  geometry: GeoJSONPolygon | null | undefined
}

function fieldStyle(_properties: ParcelProperties, selected: boolean): PathOptions {
  return {
    color: FIELD_COLOR,
    fillColor: FIELD_COLOR,
    fillOpacity: 0.22,
    weight: 2,
    ...(selected ? SELECTED_PARCEL_STYLE : {}),
  }
}

const fieldTooltip = (properties: ParcelProperties) => ({ title: properties.name, lines: [] })

type FieldMapModalProps = {
  open: boolean
  fields: MapField[]
  title?: string
  description?: string
  onClose: () => void
}

/**
 * Terenurile pe hartă, cu aceeași hartă ca pagina Hartă fermă (`ParcelMap`): doar contururile,
 * numele apare la hover, iar clicul selectează terenul.
 */
export default function FieldMapModal({
  open,
  fields,
  title = 'Toate terenurile pe hartă',
  description,
  onClose,
}: FieldMapModalProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const features = useMemo<MapFeature<ParcelProperties>[]>(
    () =>
      fields
        .filter((field) => (field.geometry?.coordinates[0]?.length ?? 0) > 0)
        .map((field) => ({
          type: 'Feature',
          geometry: field.geometry as GeoJSONPolygon,
          properties: { field_id: field.id, name: field.name },
        })),
    [fields]
  )
  const selected = features.find((feature) => feature.properties.field_id === selectedId)

  const contentDescription =
    description ??
    (features.length > 0
      ? 'Treci cu mouse-ul peste un teren ca să-i vezi numele; clic ca să-l selectezi.'
      : 'Nu există terenuri adăugate încă.')

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="lg">
      <DialogTitle>{title}</DialogTitle>
      <DialogContent sx={{ pt: 0 }}>
        <Box sx={{ mb: 2, color: 'text.secondary' }}>{contentDescription}</Box>
        <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
          <ParcelMap
            features={features}
            getStyle={fieldStyle}
            getTooltip={fieldTooltip}
            selectedId={selectedId}
            onSelect={(properties) => setSelectedId(properties.field_id)}
            emptyText="Nu există terenuri cu contur pe hartă."
            fitAllButton
          />
        </Box>
        {selected && (
          <Box sx={{ mt: 1.5, fontWeight: 700 }} aria-live="polite">
            Teren selectat: {selected.properties.name}
          </Box>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} variant="contained">
          Închide
        </Button>
      </DialogActions>
    </Dialog>
  )
}
