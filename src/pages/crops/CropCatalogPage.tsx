import { useMemo, useState } from 'react'
import { AddOutlined, CloseOutlined, SearchOutlined } from '@mui/icons-material'
import {
  Box,
  Button,
  Card,
  IconButton,
  InputAdornment,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import type { Crop } from '../../api/crops.api'
import { ModalConfirmAction } from '../../components'
import {
  useCrops,
  useCropVarieties,
  useDeleteCrop,
  useFieldCrops,
  useSeasons,
} from '../../hooks/useCrops'
import { useHasPermission } from '../../hooks/usePermissions'
import { useUrlFilters } from '../../hooks/useUrlFilters'
import { useNotificationStore } from '../../store/notification.store'
import { getApiErrorMessage } from '../../utils/getApiErrorMessage'
import { ReportError } from '../reports/components/ReportStates'
import CropDetail from './catalog/CropDetail'
import CropList from './catalog/CropList'
import { buildCatalog } from './catalog/catalogStats'
import CropDialog from './components/CropDialog'

/**
 * Catalogul de culturi: în stânga culturile, în dreapta cultura aleasă, cu hibrizii și soiurile ei
 * comparate între ele. Cultura și hibridul deschis stau în URL.
 */
export default function CropCatalogPage() {
  const show = useNotificationStore((state) => state.show)
  const canWrite = useHasPermission('crops:write')
  const { values, update } = useUrlFilters(['crop', 'variety'] as const)
  const [search, setSearch] = useState('')
  const [cropDialog, setCropDialog] = useState<{ open: boolean; crop: Crop | null }>({
    open: false,
    crop: null,
  })
  const [deleteTarget, setDeleteTarget] = useState<Crop | null>(null)
  const deleteCrop = useDeleteCrop()

  const cropsQuery = useCrops()
  const varietiesQuery = useCropVarieties({ include_archived: true })
  const fieldCropsQuery = useFieldCrops()
  const { data: seasons } = useSeasons()
  const queries = [cropsQuery, varietiesQuery, fieldCropsQuery]
  const activeSeason = (seasons ?? []).find((season) => season.is_active) ?? seasons?.[0]

  const items = useMemo(
    () =>
      buildCatalog(
        cropsQuery.data ?? [],
        varietiesQuery.data ?? [],
        fieldCropsQuery.data ?? [],
        activeSeason?.id,
        search
      ),
    [cropsQuery.data, varietiesQuery.data, fieldCropsQuery.data, activeSeason?.id, search]
  )
  // fără alegere (sau când căutarea o ascunde), se vede prima cultură din listă
  const selected = items.find((item) => item.crop.id === Number(values.crop)) ?? items[0]
  const selectedCropId = selected?.crop.id
  const selectedFieldCrops = useMemo(
    () => (fieldCropsQuery.data ?? []).filter((item) => item.crop_id === selectedCropId),
    [fieldCropsQuery.data, selectedCropId]
  )

  const confirmDelete = () => {
    if (!deleteTarget) return
    deleteCrop.mutate(deleteTarget.id, {
      onSuccess: () => {
        show('Cultura a fost ștearsă din catalog.', 'success')
        update({ crop: '', variety: '' })
      },
      onError: (error: unknown) =>
        show(getApiErrorMessage(error, 'Nu am putut șterge cultura.'), 'error'),
      onSettled: () => setDeleteTarget(null),
    })
  }

  return (
    <Stack spacing={2.5}>
      <Stack direction="row" useFlexGap sx={{ gap: 1.5, alignItems: 'center', flexWrap: 'wrap' }}>
        <Typography
          component="h1"
          sx={{ flex: '1 1 220px', fontWeight: 700, fontSize: '1.5rem', color: '#0d1f17' }}
        >
          Catalog de culturi
        </Typography>
        <TextField
          size="small"
          placeholder="Caută o cultură sau un hibrid"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          sx={{ flex: { xs: '1 1 100%', sm: '0 1 300px' } }}
          slotProps={{
            htmlInput: { 'aria-label': 'Caută o cultură sau un hibrid' },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchOutlined fontSize="small" />
                </InputAdornment>
              ),
              endAdornment: search && (
                <InputAdornment position="end">
                  <IconButton
                    size="small"
                    edge="end"
                    aria-label="Golește căutarea"
                    onClick={() => setSearch('')}
                  >
                    <CloseOutlined fontSize="small" />
                  </IconButton>
                </InputAdornment>
              ),
            },
          }}
        />
        {canWrite && (
          <Button
            variant="contained"
            startIcon={<AddOutlined />}
            onClick={() => setCropDialog({ open: true, crop: null })}
            sx={{ height: 40 }}
          >
            Cultură nouă
          </Button>
        )}
      </Stack>

      {queries.some((query) => query.isError) ? (
        <ReportError
          message="Nu am putut încărca catalogul. Verifică conexiunea, apoi reîncearcă."
          onRetry={() => queries.forEach((query) => query.refetch())}
        />
      ) : (
        <Box
          sx={{
            display: 'grid',
            gap: 2.5,
            alignItems: 'start',
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '300px minmax(0, 1fr)' },
          }}
        >
          {queries.some((query) => query.isPending) ? (
            <>
              <Skeleton variant="rounded" sx={{ height: { xs: 72, md: 420 } }} />
              <Skeleton variant="rounded" height={420} />
            </>
          ) : selected ? (
            <>
              <CropList
                items={items}
                selectedId={selected.crop.id}
                onSelect={(item) =>
                  update({
                    crop: String(item.crop.id),
                    // ales după un hibrid căutat: se deschide direct hibridul
                    variety: item.matches[0] ? String(item.matches[0].id) : '',
                  })
                }
              />
              <CropDetail
                key={selected.crop.id}
                item={selected}
                fieldCrops={selectedFieldCrops}
                seasons={seasons ?? []}
                activeSeason={activeSeason}
                openVarietyId={values.variety ? Number(values.variety) : selected.matches[0]?.id}
                onOpenVariety={(id) =>
                  update({ crop: String(selected.crop.id), variety: id ? String(id) : '' })
                }
                canWrite={canWrite}
                onEdit={() => setCropDialog({ open: true, crop: selected.crop })}
                onDelete={() => setDeleteTarget(selected.crop)}
              />
            </>
          ) : (
            <Card sx={{ gridColumn: '1 / -1', p: 5, textAlign: 'center' }}>
              <Typography sx={{ color: 'text.secondary' }}>
                {search
                  ? `Nicio cultură și niciun hibrid nu se potrivește cu „${search}”.`
                  : 'Catalogul e gol. Adaugă prima cultură, apoi hibrizii pe care îi semeni.'}
              </Typography>
            </Card>
          )}
        </Box>
      )}

      <CropDialog
        open={cropDialog.open}
        crop={cropDialog.crop}
        onClose={() => setCropDialog({ open: false, crop: null })}
      />
      <ModalConfirmAction
        open={Boolean(deleteTarget)}
        title="Confirmă ștergerea"
        description={
          deleteTarget
            ? `Cultura „${deleteTarget.name}” și hibrizii ei vor fi șterse din catalog.`
            : ''
        }
        confirmText="Șterge"
        loading={deleteCrop.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </Stack>
  )
}
