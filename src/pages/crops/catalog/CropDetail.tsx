import { useMemo, useState } from 'react'
import { DeleteOutlined, EditOutlined, ExpandMoreOutlined } from '@mui/icons-material'
import {
  Box,
  Button,
  Card,
  Collapse,
  IconButton,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material'
import type { CropVariety, FieldCrop, Season } from '../../../api/crops.api'
import { ModalConfirmAction } from '../../../components'
import { useDeleteCropVariety, useUpdateCropVariety } from '../../../hooks/useCrops'
import { useNotificationStore } from '../../../store/notification.store'
import { getApiErrorMessage } from '../../../utils/getApiErrorMessage'
import CropVarietyDialog from '../components/CropVarietyDialog'
import { formatNumber } from '../components/cropFormat'
import CropBadge from './CropBadge'
import QuickAddVariety from './QuickAddVariety'
import SeasonYieldBars from './SeasonYieldBars'
import VarietyRow from './VarietyRow'
import { sortVarieties, yieldBySeason, type CatalogCrop, type VarietySort } from './catalogStats'

type CropDetailProps = {
  item: CatalogCrop
  /** Cultura pe terenuri, în toate sezoanele. */
  fieldCrops: FieldCrop[]
  seasons: Season[]
  activeSeason: Season | undefined
  openVarietyId: number | undefined
  onOpenVariety: (id: number | undefined) => void
  canWrite: boolean
  onEdit: () => void
  onDelete: () => void
}

export default function CropDetail({
  item,
  fieldCrops,
  seasons,
  activeSeason,
  openVarietyId,
  onOpenVariety,
  canWrite,
  onEdit,
  onDelete,
}: CropDetailProps) {
  const { crop, varieties } = item
  const show = useNotificationStore((state) => state.show)
  const updateVariety = useUpdateCropVariety()
  const deleteVariety = useDeleteCropVariety()
  const [sort, setSort] = useState<VarietySort>('yield')
  const [archiveOpen, setArchiveOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<CropVariety | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<CropVariety | null>(null)

  const points = useMemo(() => yieldBySeason(fieldCrops, seasons), [fieldCrops, seasons])
  const active = sortVarieties(
    varieties.filter((variety) => !variety.archived),
    sort
  )
  const archived = sortVarieties(
    varieties.filter((variety) => variety.archived),
    sort
  )
  // un hibrid arhivat deschis din adresă sau din căutare trebuie să se vadă
  const showArchived = archiveOpen || archived.some((variety) => variety.id === openVarietyId)
  const maxYield = Math.max(...varieties.map((variety) => variety.avg_yield_per_ha ?? 0), 0.01)
  const harvested = active.filter((variety) => variety.avg_yield_per_ha != null)
  const bestId = harvested.length > 1 ? sortVarieties(harvested, 'yield')[0].id : undefined
  const mostlySoi =
    varieties.filter((variety) => variety.kind === 'variety').length > varieties.length / 2

  const toggleArchived = (variety: CropVariety) =>
    updateVariety.mutate(
      {
        id: variety.id,
        payload: {
          name: variety.name,
          kind: variety.kind,
          producer: variety.producer,
          maturity_group: variety.maturity_group,
          notes: variety.notes,
          archived: !variety.archived,
        },
      },
      {
        onSuccess: () =>
          show(
            variety.archived
              ? `${variety.name} poate fi ales din nou.`
              : `${variety.name} a fost arhivat: rămâne în istoric, dar nu mai poate fi ales.`,
            'success'
          ),
        onError: (error: unknown) => show(getApiErrorMessage(error, 'Nu am putut salva.'), 'error'),
      }
    )

  const confirmDelete = () => {
    if (!deleteTarget) return
    deleteVariety.mutate(deleteTarget.id, {
      onSuccess: () => show(`${deleteTarget.name} a fost șters.`, 'success'),
      onError: (error: unknown) => show(getApiErrorMessage(error, 'Nu am putut șterge.'), 'error'),
      onSettled: () => setDeleteTarget(null),
    })
  }

  const renderRow = (variety: CropVariety) => {
    const own = fieldCrops.filter((fieldCrop) => fieldCrop.variety_id === variety.id)
    return (
      <VarietyRow
        key={variety.id}
        variety={variety}
        color={crop.color}
        open={variety.id === openVarietyId}
        onToggle={() => onOpenVariety(variety.id === openVarietyId ? undefined : variety.id)}
        maxYield={maxYield}
        best={variety.id === bestId}
        points={yieldBySeason(own, seasons)}
        cropPoints={points}
        seasonCrops={own.filter((fieldCrop) => fieldCrop.season_id === activeSeason?.id)}
        canWrite={canWrite}
        saving={updateVariety.isPending}
        onEdit={() => setEditTarget(variety)}
        onArchive={() => toggleArchived(variety)}
        onDelete={() => setDeleteTarget(variety)}
      />
    )
  }

  return (
    <Card component="section" aria-label={crop.name} sx={{ p: { xs: 2, sm: 3 } }}>
      <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
        <CropBadge crop={crop} size={52} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography component="h2" sx={{ fontWeight: 700, fontSize: '1.3rem', lineHeight: 1.25 }}>
            {crop.name}
          </Typography>
          <Typography sx={{ fontSize: '0.85rem', color: 'text.secondary' }}>
            {[
              crop.category || 'fără categorie',
              `producția în ${crop.yield_unit}`,
              crop.rotation_years
                ? `revine pe același teren după ${crop.rotation_years === 1 ? 'un an' : `${crop.rotation_years} ani`}`
                : null,
              crop.code ? `cod ${crop.code}` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Typography>
        </Box>
        {canWrite && (
          <Stack direction="row">
            <Tooltip title="Editează cultura">
              <IconButton onClick={onEdit} aria-label="Editează cultura">
                <EditOutlined />
              </IconButton>
            </Tooltip>
            {/* o cultură semănată vreodată nu se poate șterge, deci butonul nici nu apare */}
            {!item.everSown && (
              <Tooltip title="Șterge cultura">
                <IconButton color="error" onClick={onDelete} aria-label="Șterge cultura">
                  <DeleteOutlined />
                </IconButton>
              </Tooltip>
            )}
          </Stack>
        )}
      </Stack>
      {crop.notes && (
        <Typography sx={{ mt: 1.5, fontSize: '0.875rem', maxWidth: '70ch' }}>
          {crop.notes}
        </Typography>
      )}

      {points.length > 0 && (
        <Box
          sx={{
            mt: 2.5,
            display: 'grid',
            gap: 3,
            alignItems: 'start',
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'auto minmax(0, 1fr)' },
          }}
        >
          <Box sx={{ pr: { sm: 3 } }}>
            <Typography sx={{ fontSize: '0.8rem', color: 'text.secondary' }}>
              {activeSeason?.name ?? 'Sezonul curent'}
            </Typography>
            <Typography sx={{ fontWeight: 700, fontSize: '1.9rem', lineHeight: 1.2 }}>
              {formatNumber(item.seasonAreaHa, 0)} ha
            </Typography>
            <Typography sx={{ fontSize: '0.8rem', color: 'text.secondary' }}>
              {item.seasonFields === 0
                ? 'nesemănată'
                : item.seasonFields === 1
                  ? 'pe un teren'
                  : `pe ${item.seasonFields} terenuri`}
            </Typography>
          </Box>
          <Box>
            <Typography sx={{ fontSize: '0.8rem', color: 'text.secondary', mb: 1 }}>
              Randament pe sezoane, {crop.yield_unit}/ha
            </Typography>
            <SeasonYieldBars points={points} color={crop.color} unit={crop.yield_unit} />
          </Box>
        </Box>
      )}

      <Stack
        direction="row"
        useFlexGap
        sx={{ mt: 3.5, mb: 1.5, gap: 1, alignItems: 'center', flexWrap: 'wrap' }}
      >
        <Box sx={{ flex: '1 1 220px' }}>
          <Typography component="h3" sx={{ fontWeight: 600, fontSize: '1rem' }}>
            Hibrizi și soiuri
          </Typography>
          <Typography sx={{ fontSize: '0.8rem', color: 'text.secondary' }}>
            Pe un teren, într-un sezon, se seamănă unul singur.
          </Typography>
        </Box>
        {active.length > 1 && (
          <ToggleButtonGroup
            exclusive
            size="small"
            value={sort}
            onChange={(_, value: VarietySort | null) => value && setSort(value)}
            aria-label="Ordonează după"
          >
            <ToggleButton value="yield" sx={{ px: 1.5, textTransform: 'none' }}>
              Randament
            </ToggleButton>
            <ToggleButton value="area" sx={{ px: 1.5, textTransform: 'none' }}>
              Suprafață totală
            </ToggleButton>
            <ToggleButton value="name" sx={{ px: 1.5, textTransform: 'none' }}>
              Nume
            </ToggleButton>
          </ToggleButtonGroup>
        )}
      </Stack>

      {active.length > 0 && (
        <Box
          aria-hidden
          sx={{
            display: { xs: 'none', sm: 'grid' },
            gridTemplateColumns: 'minmax(0, 1.2fr) minmax(0, 1fr) 84px 24px',
            columnGap: 2,
            px: 2,
            pb: 0.75,
            fontSize: '0.75rem',
            color: 'text.secondary',
          }}
        >
          <span>Nume</span>
          <span>Randament mediu, în sezoanele semănate</span>
          <Box component="span" sx={{ textAlign: 'right' }}>
            În sezon
          </Box>
        </Box>
      )}
      <Stack component="ul" spacing={1} sx={{ m: 0, p: 0, listStyle: 'none' }}>
        {active.map(renderRow)}
      </Stack>
      {active.length === 0 && (
        <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1.5 }}>
          {canWrite
            ? 'Niciun hibrid încă. Scrie-i numele mai jos, apoi îl poți alege la cultura de pe teren.'
            : 'Niciun hibrid sau soi încă.'}
        </Typography>
      )}
      {canWrite && (
        <Box sx={{ mt: 1 }}>
          <QuickAddVariety
            crop={crop}
            defaultKind={mostlySoi ? 'variety' : 'hybrid'}
            onCreated={(variety) => onOpenVariety(variety.id)}
          />
        </Box>
      )}

      {archived.length > 0 && (
        <Box sx={{ mt: 2 }}>
          <Button
            size="small"
            color="inherit"
            aria-expanded={showArchived}
            onClick={() => {
              if (showArchived && archived.some((variety) => variety.id === openVarietyId)) {
                onOpenVariety(undefined)
              }
              setArchiveOpen(!showArchived)
            }}
            endIcon={
              <ExpandMoreOutlined
                sx={{ transform: showArchived ? 'rotate(180deg)' : 'none', transition: '.2s' }}
              />
            }
            sx={{ color: 'text.secondary' }}
          >
            Arhivați ({archived.length})
          </Button>
          <Collapse in={showArchived} unmountOnExit>
            <Stack component="ul" spacing={1} sx={{ m: 0, mt: 1, p: 0, listStyle: 'none' }}>
              {archived.map(renderRow)}
            </Stack>
          </Collapse>
        </Box>
      )}

      <CropVarietyDialog variety={editTarget} onClose={() => setEditTarget(null)} />
      <ModalConfirmAction
        open={Boolean(deleteTarget)}
        title="Confirmă ștergerea"
        description={deleteTarget ? `„${deleteTarget.name}” (${crop.name}) va fi șters.` : ''}
        confirmText="Șterge"
        loading={deleteVariety.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </Card>
  )
}
