import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import { isAxiosError } from 'axios'
import { UploadFileOutlined } from '@mui/icons-material'
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Stack,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import type { Field, FieldImportProblem, UpsertFieldRequest } from '../../../api/fields.api'
import type { MapFeature } from '../../../api/map.api'
import ResponsiveTable from '../../../components/ResponsiveTable'
import { useImportFields } from '../../../hooks/useFields'
import { useNotificationStore } from '../../../store/notification.store'
import { getApiErrorMessage } from '../../../utils/getApiErrorMessage'
import ParcelMap, { type ParcelProperties } from '../../map/components/ParcelMap'
import { parseFieldFile, type ImportCandidate } from './parseFieldFile'

type Props = {
  /** Terenurile existente: numerele cadastrale deja folosite nu se mai importă. */
  existing: Field[]
  onClose: () => void
}

type Row = ImportCandidate & { selected: boolean; areaInput: string; problem?: string }

const STYLE = { color: '#1a5c38', weight: 2, fillColor: '#2d8653', fillOpacity: 0.25 }
const SELECTED_STYLE = { ...STYLE, color: '#e0861a', weight: 3, fillOpacity: 0.4 }

const formatHa = (value: number) =>
  `${value.toLocaleString('ro-RO', { maximumFractionDigits: 2 })} ha`

function parseArea(input: string): number | null {
  const value = Number(input.trim().replace(',', '.'))
  return input.trim() !== '' && Number.isFinite(value) && value > 0 ? value : null
}

/** Ce oprește un rând din import, înainte de trimitere. */
function rowProblem(row: Row, usedCadastral: Set<string>): string | undefined {
  if (row.error) return row.error
  if (!row.name.trim()) return 'Numele e obligatoriu.'
  if (!row.geometry && parseArea(row.areaInput) == null)
    return 'Fără contur: completează suprafața.'
  const cadastral = row.cadastralNumber.trim()
  if (cadastral && usedCadastral.has(cadastral))
    return `Numărul cadastral ${cadastral} există deja.`
  return undefined
}

/**
 * Importul de terenuri dintr-un fișier GeoJSON sau KML (T75): fișierul se citește în browser,
 * parcelele apar pe hartă și în tabel, unde se pot corecta sau debifa, apoi se salvează deodată.
 */
export default function FieldImportDialog({ existing, onClose }: Props) {
  const theme = useTheme()
  const fullScreen = useMediaQuery(theme.breakpoints.down('md'))
  const show = useNotificationStore((s) => s.show)
  const importFields = useImportFields()
  const inputRef = useRef<HTMLInputElement>(null)
  const [fileName, setFileName] = useState('')
  const [fileError, setFileError] = useState<string>()
  const [rows, setRows] = useState<Row[]>([])
  const [selectedKey, setSelectedKey] = useState<string | null>(null)

  const usedCadastral = useMemo(
    () => new Set(existing.map((f) => f.cadastral_number?.trim()).filter(Boolean) as string[]),
    [existing]
  )
  const existingNames = useMemo(
    () => new Set(existing.map((f) => f.name.trim().toLowerCase())),
    [existing]
  )

  const readFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const parsed = parseFieldFile(file.name, await file.text())
    setFileName(file.name)
    setFileError(parsed.error)
    setSelectedKey(null)
    setRows(
      // debifate din start doar cele care nu se pot repara aici; suprafața lipsă se completează
      parsed.candidates.map((item) => ({
        ...item,
        selected: !item.error && !usedCadastral.has(item.cadastralNumber.trim()),
        areaInput: item.areaHa == null ? '' : String(item.areaHa).replace('.', ','),
      }))
    )
  }

  const update = (key: number, patch: Partial<Row>) =>
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...patch, problem: undefined } : row))
    )

  const chosen = rows.filter((row) => row.selected)
  const blocked = chosen.filter((row) => rowProblem(row, usedCadastral))
  const totalArea = chosen.reduce((sum, row) => sum + (parseArea(row.areaInput) ?? 0), 0)
  const withoutContour = chosen.filter((row) => !row.geometry).length

  const features = useMemo<MapFeature<ParcelProperties>[]>(
    () =>
      rows
        .filter((row) => row.selected && row.geometry)
        .map((row) => ({
          type: 'Feature',
          geometry: row.geometry!,
          properties: { field_id: String(row.key), name: row.name },
        })),
    [rows]
  )

  const submit = async () => {
    const payload: UpsertFieldRequest[] = chosen.map((row) => ({
      name: row.name.trim(),
      cadastral_number: row.cadastralNumber.trim() || null,
      area_ha: parseArea(row.areaInput),
      geometry: row.geometry,
    }))
    try {
      const result = await importFields.mutateAsync(payload)
      show(`Am importat ${result.created} terenuri (${formatHa(totalArea)}).`, 'success')
      onClose()
    } catch (error) {
      const problems =
        isAxiosError(error) &&
        (error.response?.data as { problems?: FieldImportProblem[] } | undefined)?.problems
      if (problems && problems.length > 0) {
        const byKey = new Map(problems.map((p) => [chosen[p.index]?.key, p.message]))
        setRows((current) => current.map((row) => ({ ...row, problem: byKey.get(row.key) })))
      }
      show(getApiErrorMessage(error, 'Nu am putut importa terenurile.'), 'error')
    }
  }

  const busy = importFields.isPending

  return (
    <Dialog
      open
      onClose={busy ? undefined : onClose}
      fullWidth
      maxWidth="lg"
      fullScreen={fullScreen}
    >
      <DialogTitle>Importă terenuri</DialogTitle>
      <DialogContent>
        <input
          ref={inputRef}
          type="file"
          accept=".geojson,.json,.kml,.kmz,application/geo+json,application/vnd.google-earth.kml+xml"
          hidden
          onChange={readFile}
          data-testid="field-import-file"
        />
        {rows.length === 0 ? (
          <Stack spacing={2} sx={{ alignItems: 'flex-start', py: 1 }}>
            <Typography sx={{ fontSize: '0.9rem' }}>
              Alege un fișier <strong>GeoJSON</strong> sau <strong>KML</strong> cu parcelele fermei
              (export din Google Earth, din QGIS sau din aplicația APIA), cu coordonate în grade
              (WGS84). Parcelele apar pe hartă și le poți corecta înainte de salvare.
            </Typography>
            <Button
              variant="contained"
              startIcon={<UploadFileOutlined />}
              onClick={() => inputRef.current?.click()}
            >
              Alege fișierul
            </Button>
            {fileError && <Alert severity="error">{fileError}</Alert>}
          </Stack>
        ) : (
          <Stack spacing={2}>
            <Typography sx={{ fontSize: '0.85rem', color: 'text.secondary' }}>
              {fileName}: {rows.length} parcele · alese {chosen.length} · {formatHa(totalArea)}
              {withoutContour > 0 ? ` · ${withoutContour} fără contur` : ''}
            </Typography>
            <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
              <ParcelMap
                features={features}
                getStyle={(_, selected) => (selected ? SELECTED_STYLE : STYLE)}
                getTooltip={(properties) => ({ title: properties.name, lines: [] })}
                selectedId={selectedKey}
                onSelect={(properties) => setSelectedKey(properties.field_id)}
                emptyText="Nicio parcelă aleasă nu are contur."
                height={fullScreen ? 260 : 340}
              />
            </Paper>
            <TableContainer sx={{ maxHeight: { md: 360 } }}>
              <ResponsiveTable size="small" stickyHeader aria-label="Parcelele din fișier">
                <TableHead>
                  <TableRow>
                    <TableCell padding="checkbox">
                      <Checkbox
                        checked={chosen.length === rows.length}
                        indeterminate={chosen.length > 0 && chosen.length < rows.length}
                        onChange={(event) =>
                          setRows((current) =>
                            current.map((row) => ({ ...row, selected: event.target.checked }))
                          )
                        }
                        slotProps={{ input: { 'aria-label': 'Toate parcelele' } }}
                      />
                    </TableCell>
                    <TableCell>Nume</TableCell>
                    <TableCell>Nr. cadastral</TableCell>
                    <TableCell>Suprafață (ha)</TableCell>
                    <TableCell>Contur</TableCell>
                    <TableCell>Observații</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((row) => {
                    const problem = row.problem ?? rowProblem(row, usedCadastral)
                    const sameName = existingNames.has(row.name.trim().toLowerCase())
                    return (
                      <TableRow
                        key={row.key}
                        selected={selectedKey === String(row.key)}
                        onClick={() => row.geometry && setSelectedKey(String(row.key))}
                      >
                        <TableCell padding="checkbox">
                          <Checkbox
                            checked={row.selected}
                            disabled={Boolean(row.error)}
                            onChange={(event) =>
                              update(row.key, { selected: event.target.checked })
                            }
                            slotProps={{ input: { 'aria-label': `Importă ${row.name}` } }}
                          />
                        </TableCell>
                        <TableCell>
                          <TextField
                            size="small"
                            value={row.name}
                            onChange={(event) => update(row.key, { name: event.target.value })}
                            slotProps={{ htmlInput: { 'aria-label': 'Nume' } }}
                            sx={{ minWidth: 160 }}
                          />
                        </TableCell>
                        <TableCell>
                          <TextField
                            size="small"
                            value={row.cadastralNumber}
                            onChange={(event) =>
                              update(row.key, { cadastralNumber: event.target.value })
                            }
                            slotProps={{ htmlInput: { 'aria-label': 'Nr. cadastral' } }}
                            sx={{ minWidth: 120 }}
                          />
                        </TableCell>
                        <TableCell>
                          <TextField
                            size="small"
                            value={row.areaInput}
                            onChange={(event) => update(row.key, { areaInput: event.target.value })}
                            slotProps={{
                              htmlInput: { 'aria-label': 'Suprafață (ha)', inputMode: 'decimal' },
                            }}
                            sx={{ width: 100 }}
                          />
                        </TableCell>
                        <TableCell>{row.geometry ? 'da' : 'fără'}</TableCell>
                        <TableCell sx={{ fontSize: '0.78rem', maxWidth: { md: 260 } }}>
                          {problem && (
                            <Box
                              component="span"
                              sx={{
                                color: row.selected ? 'error.main' : 'text.secondary',
                                display: 'block',
                              }}
                            >
                              {problem}
                            </Box>
                          )}
                          {[
                            ...row.notes,
                            ...(sameName ? ['există un teren cu același nume'] : []),
                          ].join('; ')}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </ResponsiveTable>
            </TableContainer>
            {fileError && <Alert severity="error">{fileError}</Alert>}
          </Stack>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, flexWrap: 'wrap', gap: 1 }}>
        {rows.length > 0 && (
          <Button onClick={() => inputRef.current?.click()} disabled={busy} sx={{ mr: 'auto' }}>
            Alt fișier
          </Button>
        )}
        <Button onClick={onClose} color="inherit" disabled={busy}>
          Anulează
        </Button>
        {rows.length > 0 && (
          <Button
            variant="contained"
            onClick={submit}
            loading={busy}
            disabled={chosen.length === 0 || blocked.length > 0}
          >
            Importă {chosen.length} {chosen.length === 1 ? 'teren' : 'terenuri'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  )
}
