import { useState } from 'react'
import {
  AddOutlined,
  ArchiveOutlined,
  DeleteOutlined,
  EditOutlined,
  UnarchiveOutlined,
} from '@mui/icons-material'
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  FormControlLabel,
  IconButton,
  MenuItem,
  Stack,
  Switch,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import type { Crop, CropVariety } from '../../../api/crops.api'
import { ModalConfirmAction } from '../../../components'
import ResponsiveTable from '../../../components/ResponsiveTable'
import {
  useCropVarieties,
  useDeleteCropVariety,
  useUpdateCropVariety,
} from '../../../hooks/useCrops'
import { useNotificationStore } from '../../../store/notification.store'
import { getApiErrorMessage } from '../../../utils/getApiErrorMessage'
import CropVarietyDialog from './CropVarietyDialog'
import Section from './Section'
import { formatNumber, VARIETY_KIND_LABEL } from './cropFormat'

type CropVarietiesSectionProps = {
  crops: Crop[]
  canWrite: boolean
}

/** De câte ori a fost semănat hibridul, în toate sezoanele: „de 4 ori · 212 ha · 2 sezoane”. */
function usageLabel(variety: CropVariety) {
  if (variety.field_crops_count === 0) return 'Nesemănat încă'
  const fields = variety.field_crops_count === 1 ? 'o dată' : `de ${variety.field_crops_count} ori`
  const seasons = variety.seasons_count === 1 ? '1 sezon' : `${variety.seasons_count} sezoane`
  return `${fields} · ${formatNumber(variety.total_area_ha, 0)} ha · ${seasons}`
}

/**
 * Hibrizii și soiurile culturilor din catalog. Pe un teren, într-un sezon, se seamănă unul singur,
 * ales la „cultura pe teren”; cel arhivat rămâne în istoric, dar nu mai poate fi ales.
 */
export default function CropVarietiesSection({ crops, canWrite }: CropVarietiesSectionProps) {
  const show = useNotificationStore((state) => state.show)
  const [cropFilter, setCropFilter] = useState('')
  const [showArchived, setShowArchived] = useState(false)
  const { data: varieties, isPending } = useCropVarieties({ include_archived: true })
  const updateVariety = useUpdateCropVariety()
  const deleteVariety = useDeleteCropVariety()
  const [dialog, setDialog] = useState<{ open: boolean; variety: CropVariety | null }>({
    open: false,
    variety: null,
  })
  const [deleteTarget, setDeleteTarget] = useState<CropVariety | null>(null)

  const archivedCount = (varieties ?? []).filter((variety) => variety.archived).length
  const visible = (varieties ?? []).filter(
    (variety) =>
      (showArchived || !variety.archived) && (!cropFilter || variety.crop_id === Number(cropFilter))
  )

  const setArchived = (variety: CropVariety, archived: boolean) => {
    updateVariety.mutate(
      {
        id: variety.id,
        payload: {
          name: variety.name,
          kind: variety.kind,
          producer: variety.producer,
          maturity_group: variety.maturity_group,
          notes: variety.notes,
          archived,
        },
      },
      {
        onSuccess: () =>
          show(
            archived
              ? `${variety.name} a fost arhivat: rămâne în istoric, dar nu mai poate fi ales.`
              : `${variety.name} poate fi ales din nou.`,
            'success'
          ),
        onError: (error: unknown) =>
          show(getApiErrorMessage(error, 'Nu am putut salva.'), 'error'),
      }
    )
  }

  const confirmDelete = () => {
    if (!deleteTarget) return
    deleteVariety.mutate(deleteTarget.id, {
      onSuccess: () => {
        show(`${deleteTarget.name} a fost șters.`, 'success')
        setDeleteTarget(null)
      },
      onError: (error: unknown) => {
        show(getApiErrorMessage(error, 'Nu am putut șterge.'), 'error')
        setDeleteTarget(null)
      },
    })
  }

  return (
    <Section
      title="Hibrizi și soiuri"
      subtitle="O cultură poate avea mai mulți; pe un teren, într-un sezon, se seamănă unul singur"
      action={
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: 'center' }}>
          {archivedCount > 0 && (
            <FormControlLabel
              control={
                <Switch
                  size="small"
                  checked={showArchived}
                  onChange={(event) => setShowArchived(event.target.checked)}
                />
              }
              label={`Arată și arhivate (${archivedCount})`}
              slotProps={{ typography: { sx: { fontSize: '0.8rem' } } }}
            />
          )}
          <TextField
            select
            label="Cultură"
            value={cropFilter}
            onChange={(event) => setCropFilter(event.target.value)}
            size="small"
            sx={{ minWidth: 180 }}
          >
            <MenuItem value="">Toate culturile</MenuItem>
            {crops.map((crop) => (
              <MenuItem key={crop.id} value={String(crop.id)}>
                {crop.name}
              </MenuItem>
            ))}
          </TextField>
          {canWrite && (
            <Button
              size="small"
              variant="outlined"
              startIcon={<AddOutlined />}
              disabled={crops.length === 0}
              onClick={() => setDialog({ open: true, variety: null })}
              sx={{ whiteSpace: 'nowrap' }}
            >
              Hibrid sau soi nou
            </Button>
          )}
        </Stack>
      }
    >
      {isPending ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
          <CircularProgress size={24} />
        </Box>
      ) : visible.length === 0 ? (
        <Typography sx={{ color: 'text.secondary', py: 3, textAlign: 'center' }}>
          {cropFilter
            ? 'Cultura aleasă nu are încă niciun hibrid sau soi.'
            : 'Niciun hibrid sau soi încă. Adaugă-i pe cei pe care îi semeni, apoi alege-i la cultura de pe teren.'}
        </Typography>
      ) : (
        <ResponsiveTable size="small" aria-label="Hibrizi și soiuri">
          <TableHead>
            <TableRow>
              <TableCell>Nume</TableCell>
              <TableCell>Cultură</TableCell>
              <TableCell>Fel</TableCell>
              <TableCell>Producător</TableCell>
              <TableCell>Maturitate</TableCell>
              <TableCell>Semănat</TableCell>
              <TableCell align="right">Randament mediu</TableCell>
              <TableCell>Sămânță în stoc</TableCell>
              {canWrite && <TableCell align="right">Acțiuni</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {visible.map((variety) => (
              <TableRow
                key={variety.id}
                hover
                sx={variety.archived ? { '& td': { color: 'text.secondary' } } : undefined}
              >
                <TableCell sx={{ fontWeight: 600 }}>
                  {variety.name}
                  {variety.archived && (
                    <Chip size="small" label="Arhivat" sx={{ ml: 1, height: 20 }} />
                  )}
                </TableCell>
                <TableCell>{variety.crop_name}</TableCell>
                <TableCell>{VARIETY_KIND_LABEL[variety.kind]}</TableCell>
                <TableCell>{variety.producer || '-'}</TableCell>
                <TableCell>{variety.maturity_group || '-'}</TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>{usageLabel(variety)}</TableCell>
                <TableCell align="right" sx={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
                  {variety.avg_yield_per_ha != null
                    ? `${formatNumber(variety.avg_yield_per_ha, 2)} ${variety.yield_unit}/ha`
                    : '-'}
                </TableCell>
                <TableCell>
                  {variety.seed_resources.length === 0
                    ? '-'
                    : variety.seed_resources
                        .map((seed) => `${formatNumber(seed.quantity, 1)} ${seed.unit}`)
                        .join(' · ')}
                </TableCell>
                {canWrite && (
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    <Tooltip title="Editează">
                      <IconButton
                        size="small"
                        onClick={() => setDialog({ open: true, variety })}
                        aria-label={`Editează ${variety.name}`}
                      >
                        <EditOutlined fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip
                      title={
                        variety.archived
                          ? 'Scoate din arhivă'
                          : 'Arhivează: nu mai poate fi ales, istoricul rămâne'
                      }
                    >
                      <IconButton
                        size="small"
                        disabled={updateVariety.isPending}
                        onClick={() => setArchived(variety, !variety.archived)}
                        aria-label={
                          variety.archived
                            ? `Scoate din arhivă ${variety.name}`
                            : `Arhivează ${variety.name}`
                        }
                      >
                        {variety.archived ? (
                          <UnarchiveOutlined fontSize="small" />
                        ) : (
                          <ArchiveOutlined fontSize="small" />
                        )}
                      </IconButton>
                    </Tooltip>
                    {variety.field_crops_count === 0 && (
                      <Tooltip title="Șterge">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => setDeleteTarget(variety)}
                          aria-label={`Șterge ${variety.name}`}
                        >
                          <DeleteOutlined fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </ResponsiveTable>
      )}

      <CropVarietyDialog
        open={dialog.open}
        variety={dialog.variety}
        crops={crops}
        defaultCropId={cropFilter ? Number(cropFilter) : undefined}
        onClose={() => setDialog({ open: false, variety: null })}
      />
      <ModalConfirmAction
        open={Boolean(deleteTarget)}
        title="Confirmă ștergerea"
        description={
          deleteTarget ? `„${deleteTarget.name}” (${deleteTarget.crop_name}) va fi șters.` : ''
        }
        confirmText="Șterge"
        loading={deleteVariety.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </Section>
  )
}
