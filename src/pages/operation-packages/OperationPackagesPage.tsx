import { useState } from 'react'
import {
  AddOutlined,
  ArrowForwardOutlined,
  DeleteOutlined,
  EditOutlined,
  EventAvailableOutlined,
  PlaylistAddCheckOutlined,
} from '@mui/icons-material'
import {
  Box,
  Button,
  Card,
  Chip,
  IconButton,
  Skeleton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material'
import type { OperationPackage } from '../../api/operationPackage.api'
import { ModalConfirmAction } from '../../components'
import { useDeleteOperationPackage, useOperationPackages } from '../../hooks/useOperationPackages'
import { useHasPermission } from '../../hooks/usePermissions'
import { useNotificationStore } from '../../store/notification.store'
import { getApiErrorMessage } from '../../utils/getApiErrorMessage'
import FromPackageDialog from '../field-operations/components/FromPackageDialog'
import PackageFormDialog from './PackageFormDialog'
import { dayLabel } from './packageHelpers'

function PackageCard({
  pkg,
  canWrite,
  canPlan,
  onEdit,
  onDelete,
  onPlan,
}: {
  pkg: OperationPackage
  canWrite: boolean
  canPlan: boolean
  onEdit: () => void
  onDelete: () => void
  onPlan: () => void
}) {
  const lastDay = pkg.steps.at(-1)?.offset_days ?? 0
  return (
    <Card sx={{ p: { xs: 2, sm: 2.5 } }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1}
        sx={{ alignItems: { sm: 'flex-start' }, justifyContent: 'space-between' }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography component="h2" sx={{ fontWeight: 700, fontSize: '1.05rem' }}>
            {pkg.name}
          </Typography>
          <Typography sx={{ fontSize: '0.85rem', color: 'text.secondary' }}>
            {pkg.steps.length} {pkg.steps.length === 1 ? 'lucrare' : 'lucrări'}
            {lastDay > 0 ? ` în ${lastDay + 1} zile` : ' în aceeași zi'}
            {pkg.description ? ` · ${pkg.description}` : ''}
          </Typography>
        </Box>
        <Stack direction="row" spacing={0.5} sx={{ flexShrink: 0, alignItems: 'center' }}>
          {canPlan && (
            <Button size="small" startIcon={<EventAvailableOutlined />} onClick={onPlan}>
              Planifică pe un teren
            </Button>
          )}
          {canWrite && (
            <>
              <Tooltip title="Editează">
                <IconButton size="small" aria-label={`Editează ${pkg.name}`} onClick={onEdit}>
                  <EditOutlined fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title="Șterge">
                <IconButton size="small" aria-label={`Șterge ${pkg.name}`} onClick={onDelete}>
                  <DeleteOutlined fontSize="small" />
                </IconButton>
              </Tooltip>
            </>
          )}
        </Stack>
      </Stack>
      <Stack
        direction="row"
        useFlexGap
        sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 0.75, mt: 1.5 }}
      >
        {pkg.steps.map((step, index) => (
          <Stack
            key={step.id ?? index}
            direction="row"
            spacing={0.75}
            sx={{ alignItems: 'center' }}
          >
            {index > 0 && (
              <ArrowForwardOutlined sx={{ fontSize: 16, color: 'text.disabled' }} aria-hidden />
            )}
            <Chip
              size="small"
              variant="outlined"
              color={step.template_deleted ? 'error' : 'default'}
              label={`${step.template_name} · ${dayLabel(step.offset_days)}`}
              title={
                step.template_deleted
                  ? 'Template-ul a fost șters; editează pachetul.'
                  : step.operation_label
              }
            />
          </Stack>
        ))}
      </Stack>
    </Card>
  )
}

/**
 * Pachetele de lucrări (T58): lucrări care se fac mereu împreună (ex. o coasă de lucernă), ca să
 * se planifice pe un teren dintr-un singur formular.
 */
export default function OperationPackagesPage() {
  const show = useNotificationStore((s) => s.show)
  const canWrite = useHasPermission('operations:write')
  const canPlan = useHasPermission('field_operations:write')
  const { data: packages, isPending, isError, refetch } = useOperationPackages()
  const deletePackage = useDeleteOperationPackage()
  const [editing, setEditing] = useState<OperationPackage | null | undefined>(undefined)
  const [planning, setPlanning] = useState<OperationPackage | null>(null)
  const [toDelete, setToDelete] = useState<OperationPackage | null>(null)

  const confirmDelete = async () => {
    if (!toDelete) return
    try {
      await deletePackage.mutateAsync(toDelete.id)
      show('Pachetul a fost șters.', 'success')
      setToDelete(null)
    } catch (error) {
      show(getApiErrorMessage(error, 'Nu am putut șterge pachetul.'), 'error')
    }
  }

  return (
    <Box sx={{ p: { xs: 2, md: 4 } }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        sx={{ alignItems: { xs: 'stretch', sm: 'center' }, justifyContent: 'space-between', mb: 2 }}
      >
        <Box>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 0.5 }}>
            <PlaylistAddCheckOutlined sx={{ color: '#1a5c38' }} />
            <Typography
              component="h1"
              sx={{ fontSize: '1.45rem', fontWeight: 700, color: '#0d1f17' }}
            >
              Pachete de lucrări
            </Typography>
          </Stack>
          <Typography sx={{ color: 'text.secondary', maxWidth: 720, fontSize: '0.9rem' }}>
            Lucrările care se fac mereu împreună, în ordine. Din pachet se planifică toate pe un
            teren deodată, din Operațiuni pe teren → Din pachet.
          </Typography>
        </Box>
        {canWrite && (
          <Button
            variant="contained"
            startIcon={<AddOutlined />}
            onClick={() => setEditing(null)}
            sx={{ alignSelf: { xs: 'stretch', sm: 'flex-start' } }}
          >
            Pachet nou
          </Button>
        )}
      </Stack>

      {isPending ? (
        <Stack spacing={2}>
          <Skeleton variant="rounded" height={110} />
          <Skeleton variant="rounded" height={110} />
        </Stack>
      ) : isError ? (
        <Card sx={{ p: 3 }}>
          <Typography sx={{ mb: 1 }}>Nu am putut încărca pachetele.</Typography>
          <Button onClick={() => refetch()}>Încearcă din nou</Button>
        </Card>
      ) : packages.length === 0 ? (
        <Card sx={{ p: { xs: 3, sm: 4 }, textAlign: 'center' }}>
          <Typography sx={{ fontWeight: 700, mb: 1 }}>Niciun pachet de lucrări</Typography>
          <Typography sx={{ color: 'text.secondary', maxWidth: 520, mx: 'auto' }}>
            De exemplu „Lucernă, o coasă”: cosit în ziua 1, greblat în ziua 2, balotat în ziua 3,
            transportul baloților în ziua 4.
          </Typography>
        </Card>
      ) : (
        <Stack spacing={2}>
          {packages.map((pkg) => (
            <PackageCard
              key={pkg.id}
              pkg={pkg}
              canWrite={canWrite}
              canPlan={canPlan}
              onEdit={() => setEditing(pkg)}
              onDelete={() => setToDelete(pkg)}
              onPlan={() => setPlanning(pkg)}
            />
          ))}
        </Stack>
      )}

      {editing !== undefined && (
        <PackageFormDialog pkg={editing} onClose={() => setEditing(undefined)} />
      )}
      {planning && (
        <FromPackageDialog defaultPackageId={planning.id} onClose={() => setPlanning(null)} />
      )}
      <ModalConfirmAction
        open={toDelete != null}
        title="Șterge pachetul"
        description={
          toDelete
            ? `Ștergi pachetul „${toDelete.name}”? Lucrările planificate deja din el rămân.`
            : ''
        }
        confirmText="Șterge"
        loading={deletePackage.isPending}
        onClose={() => !deletePackage.isPending && setToDelete(null)}
        onConfirm={confirmDelete}
      />
    </Box>
  )
}
