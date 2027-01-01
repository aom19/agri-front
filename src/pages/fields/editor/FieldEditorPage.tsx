import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Divider,
  IconButton,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import {
  ArrowBackOutlined,
  DeleteSweepOutlined,
  SaveOutlined,
  UndoOutlined,
} from '@mui/icons-material'
import type { LatLngTuple } from 'leaflet'
import type { UpsertFieldRequest } from '../../../api/fields.api'
import { useCreateField, useField, useFields, useUpdateField } from '../../../hooks/useFields'
import { useMapDefaults } from '../../../hooks/useFarmSettings'
import { useNotificationStore } from '../../../store/notification.store'
import { getApiErrorMessage } from '../../../utils/getApiErrorMessage'
import { safeReturnPath } from '../../../utils/returnPath'
import { estimateAreaHa, geoJSONToPoints, pointsToGeoJSON } from '../fieldGeometry'
import FieldDrawMap from './FieldDrawMap'

type Draft = {
  name: string
  cadastralNumber: string
  areaHaInput: string
  points: LatLngTuple[]
}

const EMPTY_DRAFT: Draft = { name: '', cadastralNumber: '', areaHaInput: '', points: [] }

/** Limita serverului pentru o parcelă (T106): mai mult e o greșeală de introducere (ex. m²). */
const MAX_FIELD_AREA_HA = 10000

/** Suprafața scrisă de mână: gol = fără, invalid = undefined. */
function parseArea(raw: string): number | null | undefined {
  const value = raw.trim().replace(',', '.')
  if (!value) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined
}

/**
 * Adăugarea și editarea unui teren pe o pagină întreagă (`/fields/new`, `/fields/:id/edit`):
 * datele în stânga, harta pe toată înălțimea în dreapta, unde se desenează conturul.
 */
export default function FieldEditorPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const returnTo = safeReturnPath(searchParams.get('return')) ?? (id ? `/fields/${id}` : '/fields')
  const { show } = useNotificationStore()
  const mapDefaults = useMapDefaults()

  const { data: field, isPending: fieldPending, isError: fieldError } = useField(id)
  const { data: fields } = useFields()
  const createField = useCreateField()
  const updateField = useUpdateField()
  const saving = createField.isPending || updateField.isPending

  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT)
  const [loadedId, setLoadedId] = useState<string | null>(null)
  // terenul se încarcă o singură dată în formular, ca reîncărcările să nu șteargă modificările
  if (field && field.id !== loadedId) {
    setLoadedId(field.id)
    setDraft({
      name: field.name,
      cadastralNumber: field.cadastral_number ?? '',
      areaHaInput: field.area_ha == null ? '' : String(field.area_ha),
      points: geoJSONToPoints(field.geometry),
    })
  }

  const otherFields = useMemo(
    () =>
      (fields ?? [])
        .filter((item) => item.id !== id)
        .map((item) => ({ id: item.id, name: item.name, points: geoJSONToPoints(item.geometry) }))
        .filter((item) => item.points.length >= 3),
    [fields, id]
  )
  const estimatedArea = useMemo(() => estimateAreaHa(draft.points), [draft.points])

  const setPoints = (update: (points: LatLngTuple[]) => LatLngTuple[]) =>
    setDraft((prev) => ({ ...prev, points: update(prev.points) }))
  const undo = () => setPoints((points) => points.slice(0, -1))

  // Ctrl+Z (sau Cmd+Z) șterge ultimul punct, cât timp nu scrii într-un câmp
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, [contenteditable="true"]')) return
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault()
        setDraft((prev) => ({ ...prev, points: prev.points.slice(0, -1) }))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const save = () => {
    if (!draft.name.trim()) {
      show('Numele terenului este obligatoriu.', 'warning')
      return
    }
    // fără niciun punct, terenul se salvează fără contur (T75), dar cu suprafața
    if (draft.points.length > 0 && draft.points.length < 3) {
      show('Conturul trebuie să aibă cel puțin 3 puncte (sau șterge-l).', 'warning')
      return
    }
    const typedArea = parseArea(draft.areaHaInput)
    // câmpul gol, cu contur: se salvează suprafața calculată din contur
    const areaHa =
      typedArea === null && draft.points.length >= 3
        ? Math.round(estimatedArea * 100) / 100
        : typedArea
    if (areaHa === undefined) {
      show('Suprafața trebuie să fie un număr mai mare sau egal cu 0.', 'warning')
      return
    }
    if (areaHa != null && areaHa > MAX_FIELD_AREA_HA) {
      show(`Suprafața unui teren poate fi cel mult ${MAX_FIELD_AREA_HA} ha.`, 'warning')
      return
    }
    if (draft.points.length === 0 && !areaHa) {
      show('Fără contur pe hartă, completează suprafața terenului.', 'warning')
      return
    }

    const payload: UpsertFieldRequest = {
      name: draft.name.trim(),
      cadastral_number: draft.cadastralNumber.trim() || null,
      area_ha: areaHa,
      geometry: draft.points.length > 0 ? pointsToGeoJSON(draft.points) : null,
    }
    if (id) {
      updateField.mutate(
        { id, payload },
        {
          onSuccess: () => {
            show('Terenul a fost actualizat.', 'success')
            navigate(returnTo)
          },
        }
      )
      return
    }
    createField.mutate(payload, {
      onSuccess: (created) => {
        show('Terenul a fost creat.', 'success')
        navigate(created?.id ? `/fields/${created.id}` : returnTo)
      },
    })
  }

  if (isEdit && fieldPending) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress size={28} aria-label="Se încarcă terenul" />
      </Box>
    )
  }
  if (isEdit && (fieldError || !field)) {
    return (
      <Box sx={{ p: 4 }}>
        <Typography sx={{ mb: 2 }}>Terenul nu a fost găsit sau a fost șters.</Typography>
        <Button startIcon={<ArrowBackOutlined />} onClick={() => navigate('/fields')}>
          Înapoi la terenuri
        </Button>
      </Box>
    )
  }

  // motivul refuzului rămâne în formular până la următoarea salvare: poate numi mai multe lucrări
  // (T116), prea mult pentru un mesaj care dispare singur
  const saveError = isEdit ? updateField.error : createField.error

  const title = isEdit ? `Editează: ${field?.name}` : 'Teren nou'

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 2, minWidth: 0 }}>
        <IconButton onClick={() => navigate(returnTo)} aria-label="Înapoi" disabled={saving}>
          <ArrowBackOutlined />
        </IconButton>
        <Typography variant="h5" component="h1" noWrap sx={{ fontWeight: 700, flex: 1 }}>
          {title}
        </Typography>
        <Button
          onClick={() => navigate(returnTo)}
          color="inherit"
          disabled={saving}
          sx={{ display: { xs: 'none', sm: 'inline-flex' } }}
        >
          Anulează
        </Button>
        <Button
          variant="contained"
          startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <SaveOutlined />}
          onClick={save}
          disabled={saving}
        >
          {saving ? 'Se salvează...' : 'Salvează'}
        </Button>
      </Stack>

      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ alignItems: 'stretch' }}>
        <Paper variant="outlined" sx={{ p: 2, width: { md: 320 }, flexShrink: 0 }}>
          <Stack spacing={2}>
            {saveError && (
              <Alert severity="error">
                {getApiErrorMessage(
                  saveError,
                  isEdit ? 'Nu am putut actualiza terenul.' : 'Nu am putut crea terenul.'
                )}
              </Alert>
            )}
            <TextField
              label="Nume teren"
              value={draft.name}
              onChange={(event) => setDraft((prev) => ({ ...prev, name: event.target.value }))}
              required
              fullWidth
              autoFocus={!isEdit}
            />
            <TextField
              label="Număr cadastral"
              value={draft.cadastralNumber}
              onChange={(event) =>
                setDraft((prev) => ({ ...prev, cadastralNumber: event.target.value }))
              }
              fullWidth
            />
            <TextField
              label="Suprafață (ha)"
              value={draft.areaHaInput}
              onChange={(event) =>
                setDraft((prev) => ({ ...prev, areaHaInput: event.target.value }))
              }
              helperText={
                draft.points.length >= 3
                  ? `Din contur: ${estimatedArea.toFixed(2)} ha; lasă gol ca să se salveze aceasta.`
                  : 'Fără contur pe hartă, suprafața e obligatorie.'
              }
              fullWidth
            />
            {draft.points.length >= 3 && (
              <Button
                size="small"
                variant="text"
                onClick={() =>
                  setDraft((prev) => ({ ...prev, areaHaInput: estimatedArea.toFixed(2) }))
                }
                sx={{ alignSelf: 'flex-start', mt: '-8px !important' }}
              >
                Folosește {estimatedArea.toFixed(2)} ha
              </Button>
            )}

            <Divider />

            <Box>
              <Typography sx={{ fontWeight: 700, mb: 0.5 }}>Conturul</Typography>
              <Typography variant="body2" color="text.secondary" aria-live="polite">
                {draft.points.length === 0
                  ? 'Niciun punct încă.'
                  : `${draft.points.length} ${draft.points.length === 1 ? 'punct' : 'puncte'}${
                      draft.points.length < 3
                        ? ', mai trebuie cel puțin ' + (3 - draft.points.length)
                        : ''
                    }`}
              </Typography>
            </Box>
            <Stack direction="row" spacing={1}>
              <Button
                size="small"
                variant="outlined"
                startIcon={<UndoOutlined />}
                sx={{ whiteSpace: 'nowrap' }}
                onClick={undo}
                disabled={draft.points.length === 0}
              >
                Ultimul punct
              </Button>
              <Button
                size="small"
                variant="outlined"
                color="error"
                startIcon={<DeleteSweepOutlined />}
                sx={{ whiteSpace: 'nowrap' }}
                onClick={() => setPoints(() => [])}
                disabled={draft.points.length === 0}
              >
                Șterge tot
              </Button>
            </Stack>
            <Alert
              severity="info"
              variant="outlined"
              icon={false}
              sx={{ fontSize: '0.8rem', display: { xs: 'none', md: 'flex' } }}
            >
              <Box component="ul" sx={{ m: 0, pl: 2 }}>
                <li>Clic pe hartă: adaugi un colț.</li>
                <li>Trage un colț ca să-l muți; clic dreapta îl șterge.</li>
                <li>Punctele mici de pe laturi adaugă un colț între două.</li>
                <li>Rotița mouse-ului: zoom, până aproape de nivelul parcelei.</li>
                <li>Ctrl+Z: șterge ultimul punct.</li>
              </Box>
            </Alert>
          </Stack>
        </Paper>

        <Paper
          variant="outlined"
          sx={{
            flex: { md: 1 },
            minWidth: 0,
            overflow: 'hidden',
            height: { xs: '65vh', md: 'calc(100vh - 190px)' },
            minHeight: { xs: 360, md: 520 },
          }}
        >
          <FieldDrawMap
            points={draft.points}
            otherFields={otherFields}
            fallbackView={mapDefaults}
            onAddPoint={(point) => setPoints((points) => [...points, point])}
            onMovePoint={(index, point) =>
              setPoints((points) => points.map((item, i) => (i === index ? point : item)))
            }
            onInsertPoint={(index, point) =>
              setPoints((points) => [...points.slice(0, index), point, ...points.slice(index)])
            }
            onRemovePoint={(index) => setPoints((points) => points.filter((_, i) => i !== index))}
          />
        </Paper>
      </Stack>
    </Box>
  )
}
