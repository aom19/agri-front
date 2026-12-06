import { useEffect } from 'react'
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { MapContainer, Polygon, Polyline, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import type { LatLngTuple } from 'leaflet'
import { useMapDefaults } from '../../../hooks/useFarmSettings'

export type EditableField = {
  id: string | null
  name: string
  cadastralNumber: string
  areaHaInput: string
  points: LatLngTuple[]
}

function MapClickCapture({ onAddPoint }: { onAddPoint: (point: LatLngTuple) => void }) {
  useMapEvents({
    click(event) {
      onAddPoint([event.latlng.lat, event.latlng.lng])
    },
  })
  return null
}

function FieldMapFocus({ open, points }: { open: boolean; points: LatLngTuple[] }) {
  const map = useMap()

  useEffect(() => {
    if (!open || points.length === 0) return

    if (points.length === 1) {
      map.setView(points[0], 16)
      return
    }

    map.fitBounds(points, { padding: [32, 32], maxZoom: 16 })
  }, [map, open, points])

  return null
}

type FieldFormModalProps = {
  open: boolean
  mode: 'edit' | 'view'
  draft: EditableField
  estimatedArea: number
  pending: boolean
  onClose: () => void
  onSave: () => void
  onChangeName: (value: string) => void
  onChangeCadastralNumber: (value: string) => void
  onChangeArea: (value: string) => void
  onAddPoint: (point: LatLngTuple) => void
  onRemoveLastPoint: () => void
  onClearPolygon: () => void
}

export default function FieldFormModal({
  open,
  mode,
  draft,
  estimatedArea,
  pending,
  onClose,
  onSave,
  onChangeName,
  onChangeCadastralNumber,
  onChangeArea,
  onAddPoint,
  onRemoveLastPoint,
  onClearPolygon,
}: FieldFormModalProps) {
  const isViewMode = mode === 'view'
  // terenul nou se desenează pornind de la centrul fermei (Setări fermă)
  const mapDefaults = useMapDefaults()

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>
        {isViewMode ? 'Vizualizează teren' : draft.id ? 'Editează teren' : 'Creează teren'}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 0.5 }}>
          <TextField
            label="Nume teren"
            value={draft.name}
            onChange={(event) => onChangeName(event.target.value)}
            slotProps={{ input: { readOnly: isViewMode } }}
            fullWidth
          />

          <TextField
            label="Număr cadastral"
            value={draft.cadastralNumber}
            onChange={(event) => onChangeCadastralNumber(event.target.value)}
            slotProps={{ input: { readOnly: isViewMode } }}
            fullWidth
          />

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              label="Suprafață (ha)"
              value={draft.areaHaInput}
              onChange={(event) => onChangeArea(event.target.value)}
              slotProps={{ input: { readOnly: isViewMode } }}
              helperText={
                draft.points.length > 0
                  ? `Estimare din poligon: ${estimatedArea.toFixed(2)} ha`
                  : 'Fără contur pe hartă, suprafața e obligatorie.'
              }
              fullWidth
            />
            <TextField
              label="Puncte poligon"
              value={draft.points.length}
              slotProps={{ input: { readOnly: true } }}
              fullWidth
            />
          </Stack>

          <Box
            sx={{
              borderRadius: 2,
              overflow: 'hidden',
              border: '1px solid',
              borderColor: 'divider',
              height: 380,
            }}
          >
            <MapContainer
              center={mapDefaults.center}
              zoom={mapDefaults.zoom}
              style={{ height: '100%', width: '100%' }}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <FieldMapFocus open={open} points={draft.points} />
              {!isViewMode && <MapClickCapture onAddPoint={onAddPoint} />}
              {draft.points.length >= 2 && (
                <Polyline positions={draft.points} pathOptions={{ color: '#0d6e4f' }} />
              )}
              {draft.points.length >= 3 && (
                <Polygon
                  positions={draft.points}
                  pathOptions={{ color: '#0d6e4f', fillOpacity: 0.25 }}
                />
              )}
            </MapContainer>
          </Box>

          {!isViewMode && (
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
              <Button
                variant="outlined"
                onClick={onRemoveLastPoint}
                disabled={draft.points.length === 0}
              >
                Șterge ultimul punct
              </Button>
              <Button
                variant="outlined"
                color="error"
                onClick={onClearPolygon}
                disabled={draft.points.length === 0}
              >
                Curăță poligon
              </Button>
              <Typography variant="caption" sx={{ color: 'text.secondary', alignSelf: 'center' }}>
                Click pe hartă pentru a adăuga puncte.
              </Typography>
            </Stack>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="inherit" disabled={pending}>
          {isViewMode ? 'Închide' : 'Anulează'}
        </Button>
        {!isViewMode && (
          <Button onClick={onSave} variant="contained" disabled={pending}>
            {pending ? 'Se salvează...' : 'Salvează'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  )
}
