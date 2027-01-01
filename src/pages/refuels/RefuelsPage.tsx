import { useMemo, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  FormControlLabel,
  Grid,
  IconButton,
  MenuItem,
  Stack,
  Switch,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import {
  AddOutlined,
  EditOutlined,
  LocalGasStationOutlined,
  UndoOutlined,
} from '@mui/icons-material'
import type { Refuel } from '../../api/refuels.api'
import ResponsiveTable from '../../components/ResponsiveTable'
import TablePaginationBar from '../../components/TablePaginationBar'
import ModalConfirmAction from '../../components/ModalConfirmAction'
import { useMachines } from '../../hooks/useMachines'
import { usePagination } from '../../hooks/usePagination'
import { useHasPermission } from '../../hooks/usePermissions'
import { useCancelRefuel, useRefuelsPage } from '../../hooks/useRefuels'
import { useResources } from '../../hooks/useResources'
import { useUrlFilters } from '../../hooks/useUrlFilters'
import { formatDateTime } from '../../utils/dateFormat'
import { fitFontSize } from '../../utils/fitFontSize'
import { getApiErrorMessage } from '../../utils/getApiErrorMessage'
import { formatLei, formatStockQuantity } from '../../utils/stockMovements'
import CorrectRefuelDialog from './components/CorrectRefuelDialog'
import RefuelDialog from './components/RefuelDialog'
import ListEmptyState from '../../components/ListEmptyState'

const FILTER_KEYS = ['machine_id', 'resource_id', 'from', 'to', 'cancelled'] as const

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent sx={{ p: 2, '&:last-child': { pb: 2 }, containerType: 'inline-size' }}>
        <Typography variant="caption" color="text.secondary">
          {label}
        </Typography>
        <Typography variant="h6" sx={{ fontWeight: 700, fontSize: fitFontSize(value, 1.25) }}>
          {value}
        </Typography>
      </CardContent>
    </Card>
  )
}

export default function RefuelsPage() {
  const canWrite = useHasPermission('refuels:write')
  const canReadStock = useHasPermission('resources:read')
  const { values, update, reset } = useUrlFilters(FILTER_KEYS)
  const { data: machines = [] } = useMachines()
  const { data: fuels = [] } = useResources({ category: 'fuel' }, canReadStock)

  const filter = useMemo(
    () => ({
      machine_id: values.machine_id ? Number(values.machine_id) : undefined,
      resource_id: values.resource_id ? Number(values.resource_id) : undefined,
      from: values.from || undefined,
      to: values.to || undefined,
      include_cancelled: values.cancelled === '1' || undefined,
    }),
    [values.machine_id, values.resource_id, values.from, values.to, values.cancelled]
  )
  const pagination = usePagination(filter)
  const { data, isPending, isError, isPlaceholderData } = useRefuelsPage({
    ...filter,
    ...pagination.params,
  })
  const cancel = useCancelRefuel()

  const [dialogOpen, setDialogOpen] = useState(false)
  const [toCancel, setToCancel] = useState<Refuel | null>(null)
  const [toCorrect, setToCorrect] = useState<Refuel | null>(null)
  const [cancelError, setCancelError] = useState<string | null>(null)

  const selectedMachine = machines.find((machine) => machine.id === filter.machine_id)
  const summary = data?.summary
  const hasFilters = FILTER_KEYS.some((key) => values[key])

  const confirmCancel = () => {
    if (!toCancel) return
    cancel.mutate(toCancel.id, {
      onSuccess: () => {
        setToCancel(null)
        setCancelError(null)
      },
      onError: (error) => {
        setToCancel(null)
        setCancelError(getApiErrorMessage(error, 'Alimentarea nu a putut fi anulată'))
      },
    })
  }

  return (
    <Box sx={{ p: { xs: 2, md: 4 } }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, mb: 2, gap: 1.5 }}
      >
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700 }}>
            {selectedMachine ? `Alimentări · ${selectedMachine.name}` : 'Alimentări'}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Combustibilul pus în utilaje. Fiecare alimentare scade imediat din stoc, la prețul
            mediu.
          </Typography>
        </Box>
        {canWrite && (
          <Button
            variant="contained"
            startIcon={<AddOutlined />}
            onClick={() => setDialogOpen(true)}
            sx={{ flexShrink: 0 }}
          >
            Alimentare nouă
          </Button>
        )}
      </Stack>

      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid size={{ xs: 6, lg: 3 }}>
          <StatCard label="Alimentări" value={summary ? String(summary.count) : '–'} />
        </Grid>
        <Grid size={{ xs: 6, lg: 3 }}>
          <StatCard
            label="Litri"
            value={summary ? `${formatStockQuantity(summary.liters)} L` : '–'}
          />
        </Grid>
        <Grid size={{ xs: 6, lg: 3 }}>
          <StatCard
            label="Cost la prețul mediu"
            value={summary ? formatLei(summary.total_cost) : '–'}
          />
        </Grid>
        <Grid size={{ xs: 6, lg: 3 }}>
          <StatCard label="Utilaje" value={summary ? String(summary.machines) : '–'} />
        </Grid>
      </Grid>

      <Card sx={{ mb: 2 }}>
        <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            useFlexGap
            spacing={1.5}
            sx={{ alignItems: { md: 'center' }, flexWrap: { md: 'wrap' } }}
          >
            <TextField
              select
              size="small"
              slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
              label="Utilaj"
              value={values.machine_id}
              onChange={(event) => update({ machine_id: event.target.value })}
              sx={{ minWidth: 220 }}
            >
              <MenuItem value="">Toate</MenuItem>
              {machines.map((machine) => (
                <MenuItem key={machine.id} value={String(machine.id)}>
                  {machine.name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              size="small"
              slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
              label="Combustibil"
              value={values.resource_id}
              onChange={(event) => update({ resource_id: event.target.value })}
              sx={{ minWidth: 200 }}
            >
              <MenuItem value="">Toate</MenuItem>
              {fuels.map((fuel) => (
                <MenuItem key={fuel.id} value={String(fuel.id)}>
                  {fuel.name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              size="small"
              type="date"
              label="De la"
              value={values.from}
              onChange={(event) => update({ from: event.target.value })}
              slotProps={{ inputLabel: { shrink: true } }}
              sx={{ minWidth: 150 }}
            />
            <TextField
              size="small"
              type="date"
              label="Până la"
              value={values.to}
              onChange={(event) => update({ to: event.target.value })}
              slotProps={{ inputLabel: { shrink: true } }}
              sx={{ minWidth: 150 }}
            />
            <FormControlLabel
              control={
                <Switch
                  checked={values.cancelled === '1'}
                  onChange={(event) => update({ cancelled: event.target.checked ? '1' : '' })}
                />
              }
              label="Și anulate"
            />
            {hasFilters && (
              <Button size="small" onClick={reset}>
                Șterge filtrele
              </Button>
            )}
          </Stack>
        </CardContent>
      </Card>

      {cancelError && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setCancelError(null)}>
          {cancelError}
        </Alert>
      )}

      <Card>
        {isPending ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress />
          </Box>
        ) : isError ? (
          <Alert severity="error" sx={{ m: 2 }}>
            Alimentările nu au putut fi încărcate.
          </Alert>
        ) : data.items.length === 0 ? (
          <Stack sx={{ alignItems: 'center', py: 6, gap: 1, color: 'text.secondary' }}>
            <LocalGasStationOutlined fontSize="large" />
            <ListEmptyState
              emptyText="Nicio alimentare încă."
              onReset={hasFilters || isPlaceholderData ? reset : undefined}
            />
          </Stack>
        ) : (
          <>
            <TableContainer>
              <ResponsiveTable size="small" cardsBelow="md">
                <TableHead>
                  <TableRow>
                    <TableCell>Utilaj</TableCell>
                    <TableCell>Data</TableCell>
                    <TableCell>Combustibil</TableCell>
                    <TableCell align="right">Litri</TableCell>
                    <TableCell align="right">Cost</TableCell>
                    <TableCell align="right">Ore bord</TableCell>
                    <TableCell>Înregistrat de</TableCell>
                    <TableCell>Observații</TableCell>
                    <TableCell align="right">Acțiuni</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.items.map((refuel) => {
                    const cancelled = Boolean(refuel.cancelled_at)
                    return (
                      <TableRow
                        key={refuel.id}
                        hover
                        sx={cancelled ? { '& td': { color: 'text.disabled' } } : undefined}
                      >
                        <TableCell sx={{ fontWeight: 600 }}>
                          {refuel.machine_name}
                          {cancelled && (
                            <Tooltip
                              title={`Anulată ${formatDateTime(refuel.cancelled_at)}${refuel.cancelled_by_name ? `, de ${refuel.cancelled_by_name}` : ''}`}
                            >
                              <Chip size="small" label="Anulată" sx={{ ml: 1 }} />
                            </Tooltip>
                          )}
                          {refuel.provisional && (
                            <Tooltip title="Ultima alimentare a utilajului: litrii se împart pe lucrări provizoriu, până la alimentarea următoare">
                              <Chip size="small" label="Provizorie" sx={{ ml: 1 }} />
                            </Tooltip>
                          )}
                          {refuel.unallocated && (
                            <Tooltip title="Utilajul n-a lucrat până la alimentarea următoare: litrii nu sunt pe nicio lucrare">
                              <Chip size="small" color="warning" label="Nealocată" sx={{ ml: 1 }} />
                            </Tooltip>
                          )}
                        </TableCell>
                        <TableCell sx={{ whiteSpace: 'nowrap' }}>
                          {formatDateTime(refuel.refueled_at)}
                        </TableCell>
                        <TableCell>{refuel.resource_name}</TableCell>
                        <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                          {formatStockQuantity(refuel.liters)} {refuel.unit}
                        </TableCell>
                        <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                          {refuel.total_cost != null ? formatLei(refuel.total_cost) : '–'}
                        </TableCell>
                        <TableCell align="right">
                          {refuel.hour_meter != null ? formatStockQuantity(refuel.hour_meter) : '–'}
                        </TableCell>
                        <TableCell>{refuel.created_by_name ?? '–'}</TableCell>
                        <TableCell>{refuel.notes || '–'}</TableCell>
                        <TableCell align="right">
                          {canWrite && !cancelled && (
                            <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
                              <Tooltip title="Corectează momentul sau orele de pe bord">
                                <IconButton
                                  size="small"
                                  aria-label={`Corectează alimentarea ${refuel.machine_name}`}
                                  onClick={() => setToCorrect(refuel)}
                                >
                                  <EditOutlined fontSize="small" />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="Anulează alimentarea (combustibilul revine în stoc)">
                                <IconButton size="small" onClick={() => setToCancel(refuel)}>
                                  <UndoOutlined fontSize="small" />
                                </IconButton>
                              </Tooltip>
                            </Stack>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </ResponsiveTable>
            </TableContainer>
            <TablePaginationBar pagination={pagination} total={data.total} />
          </>
        )}
      </Card>

      {dialogOpen && (
        <RefuelDialog
          open
          onClose={() => setDialogOpen(false)}
          initialMachineId={filter.machine_id}
        />
      )}

      {toCorrect && <CorrectRefuelDialog refuel={toCorrect} onClose={() => setToCorrect(null)} />}

      <ModalConfirmAction
        open={toCancel != null}
        title="Anulezi alimentarea?"
        description={
          toCancel
            ? `${formatStockQuantity(toCancel.liters)} ${toCancel.unit} pentru ${toCancel.machine_name} se întorc în stocul „${toCancel.resource_name}”. Alimentarea rămâne în listă, marcată anulată.`
            : ''
        }
        confirmText="Anulează alimentarea"
        cancelText="Renunță"
        loading={cancel.isPending}
        onClose={() => setToCancel(null)}
        onConfirm={confirmCancel}
      />
    </Box>
  )
}
