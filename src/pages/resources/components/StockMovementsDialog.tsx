import { useState } from 'react'
import { CloseOutlined, UndoOutlined } from '@mui/icons-material'
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  ListSubheader,
  MenuItem,
  Stack,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material'
import type { Resource } from '../../../api/resource.api'
import {
  stockMovementsApi,
  type ManualStockMovementReason,
  type StockMovement,
} from '../../../api/stockMovement.api'
import {
  STOCK_MOVEMENTS_KEY,
  useCreateStockMovement,
  useReverseStockMovement,
} from '../../../hooks/useStockMovements'
import { useFieldCrops } from '../../../hooks/useCrops'
import { useNotificationStore } from '../../../store/notification.store'
import { getApiErrorMessage } from '../../../utils/getApiErrorMessage'
import { formatIsoDay } from '../../../utils/dateFormat'
import {
  canReverse,
  hasDocumentPrice,
  manualStockMovementReasons,
  resultingQuantity,
  reversibleNoun,
  saleMargin,
  stockMovementReasonMeta,
  todayISO,
  weightedAverage,
} from '../../../utils/stockMovements'
import { usePagedQuery } from '../../../hooks/usePagedQuery'
import { usePagination } from '../../../hooks/usePagination'
import TablePaginationBar from '../../../components/TablePaginationBar'
import ResponsiveTable from '../../../components/ResponsiveTable'
import ModalConfirmAction from '../../../components/ModalConfirmAction'

type StockMovementsDialogProps = {
  open: boolean
  resource: Resource | null
  unit: string
  canUpdate: boolean
  onClose: () => void
}

const quantityFormat = new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 3 })
const moneyFormat = new Intl.NumberFormat('ro-RO', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

function parseDecimal(value: string) {
  return Number(value.replace(',', '.'))
}

function formatQuantity(value: number) {
  return new Intl.NumberFormat('ro-RO', {
    maximumFractionDigits: 4,
    signDisplay: 'exceptZero',
  }).format(value)
}

const lei = (value: number) => `${moneyFormat.format(value)} lei`

const emptyForm = {
  quantity: '',
  unitPrice: '',
  operationDate: '',
  counterparty: '',
  documentNumber: '',
  notes: '',
  fieldCropId: '',
}

/** Partenerul sau sursa mișcării: furnizorul / clientul, lucrarea sau cultura. */
function movementSource(movement: StockMovement) {
  if (movement.counterparty) return movement.counterparty
  if (movement.field_operation_label) return movement.field_operation_label
  return movement.actor_name ? 'Manuală' : 'Sistem'
}

export default function StockMovementsDialog({
  open,
  resource,
  unit,
  canUpdate,
  onClose,
}: StockMovementsDialogProps) {
  const show = useNotificationStore((state) => state.show)
  const resourceId = resource?.id ?? 0
  // istoricul e paginat în API; la altă resursă revine la prima pagină
  const pagination = usePagination(resourceId, 10)
  const {
    data: movementsPage,
    isPending,
    isError,
  } = usePagedQuery(
    STOCK_MOVEMENTS_KEY,
    stockMovementsApi.listPage,
    { resource_id: resourceId, ...pagination.params },
    open && resourceId > 0
  )
  const movements = movementsPage?.items
  const createMovement = useCreateStockMovement()
  const reverseMovement = useReverseStockMovement()
  const [reason, setReason] = useState<ManualStockMovementReason>('purchase')
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState<string | null>(null)
  const [toReverse, setToReverse] = useState<StockMovement | null>(null)
  const today = todayISO()
  const setField = (field: keyof typeof emptyForm) => (value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }))

  // recolta manuală (ex. paie) se leagă de cultura pe teren care a produs-o. Paiele se balotează
  // adesea după ce grâul a fost închis, deci culturile închise rămân disponibile.
  const { data: fieldCrops } = useFieldCrops()
  const openCrops = (fieldCrops ?? []).filter((fc) => fc.status === 'open')
  const closedCrops = (fieldCrops ?? [])
    .filter((fc) => fc.status !== 'open')
    .sort((a, b) => (b.closed_at ?? '').localeCompare(a.closed_at ?? ''))
  const hasCrops = openCrops.length + closedCrops.length > 0

  const currentQuantity = resource?.quantity ?? 0
  const averagePrice = resource?.price_per_unit ?? 0
  const parsedQuantity = form.quantity.trim() === '' ? null : parseDecimal(form.quantity)
  const parsedPrice = form.unitPrice.trim() === '' ? null : parseDecimal(form.unitPrice)
  const validQuantity =
    parsedQuantity != null && Number.isFinite(parsedQuantity) ? parsedQuantity : null
  const validPrice =
    parsedPrice != null && Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : null

  // previzualizare, calculată ca în API
  const afterQuantity =
    validQuantity == null ? null : resultingQuantity(reason, currentQuantity, validQuantity)
  const belowZero = afterQuantity != null && afterQuantity < 0
  const belowMinimum =
    resource != null &&
    resource.minimum_quantity > 0 &&
    afterQuantity != null &&
    afterQuantity >= 0 &&
    afterQuantity < resource.minimum_quantity
  const newAverage =
    reason === 'purchase' && validQuantity != null && validQuantity > 0 && validPrice != null
      ? weightedAverage(currentQuantity, averagePrice, validQuantity, validPrice)
      : null
  const saleCost =
    reason === 'sale' && validQuantity != null && validQuantity > 0
      ? Math.round(validQuantity * averagePrice * 100) / 100
      : null
  const saleTotal =
    saleCost != null && validPrice != null
      ? Math.round(validQuantity! * validPrice * 100) / 100
      : null

  const changeReason = (next: ManualStockMovementReason | null) => {
    if (!next) return
    setReason(next)
    setError(null)
    if (next !== 'harvest') setForm((prev) => ({ ...prev, fieldCropId: '' }))
    if (!hasDocumentPrice(next))
      setForm((prev) => ({ ...prev, unitPrice: '', counterparty: '', documentNumber: '' }))
  }

  const submit = () => {
    if (
      validQuantity == null ||
      validQuantity < 0 ||
      (reason !== 'inventory' && validQuantity === 0)
    ) {
      setError(
        reason === 'inventory'
          ? 'Introdu nivelul numărat al stocului.'
          : 'Cantitatea trebuie să fie pozitivă.'
      )
      return
    }
    if (belowZero) {
      setError(
        `Ieșirea depășește stocul curent (${quantityFormat.format(currentQuantity)} ${unit}).`
      )
      return
    }
    if (hasDocumentPrice(reason) && validPrice == null) {
      setError(
        reason === 'purchase'
          ? 'Introdu prețul de cumpărare (lei pe unitate).'
          : 'Introdu prețul de vânzare (lei pe unitate).'
      )
      return
    }
    if (form.operationDate && form.operationDate > today) {
      setError('Data nu poate fi în viitor.')
      return
    }
    setError(null)
    createMovement.mutate(
      {
        resource_id: resourceId,
        reason,
        quantity: validQuantity,
        unit_price: hasDocumentPrice(reason) ? validPrice : null,
        operation_date: form.operationDate || undefined,
        counterparty: form.counterparty.trim(),
        document_number: form.documentNumber.trim(),
        field_crop_id: reason === 'harvest' && form.fieldCropId ? Number(form.fieldCropId) : null,
        notes: form.notes.trim(),
      },
      {
        onSuccess: () => {
          show(`${stockMovementReasonMeta[reason].label} înregistrată.`, 'success')
          setForm(emptyForm)
        },
        onError: (mutationError) =>
          setError(getApiErrorMessage(mutationError, 'Nu am putut înregistra mișcarea.')),
      }
    )
  }

  const confirmReverse = () => {
    if (!toReverse) return
    reverseMovement.mutate(
      { id: toReverse.id },
      {
        onSuccess: () => {
          const noun = reversibleNoun(toReverse.reason)
          show(`${noun.charAt(0).toUpperCase()}${noun.slice(1)} a fost anulată.`, 'success')
          setToReverse(null)
        },
        onError: (mutationError) => {
          show(getApiErrorMessage(mutationError, 'Nu am putut anula mișcarea.'), 'error')
          setToReverse(null)
        },
      }
    )
  }

  const priceLabel = reason === 'purchase' ? 'Preț de cumpărare' : 'Preț de vânzare'
  const partnerLabel = reason === 'purchase' ? 'Furnizor' : 'Client'

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle component="div" sx={{ pr: 6 }}>
        <Typography sx={{ color: 'text.secondary', fontSize: '0.78rem', fontWeight: 700 }}>
          Mișcări de stoc
        </Typography>
        <Typography sx={{ fontWeight: 900, fontSize: '1.3rem' }}>{resource?.name}</Typography>
        {resource && (
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <Typography sx={{ color: 'text.secondary', fontSize: '0.85rem' }}>
              Stoc curent: {quantityFormat.format(resource.quantity)} {unit}
              {resource.minimum_quantity > 0
                ? ` · prag minim ${quantityFormat.format(resource.minimum_quantity)} ${unit}`
                : ''}
              {' · preț mediu '}
              {averagePrice > 0 ? `${lei(averagePrice)} / ${unit}` : '–'}
              {averagePrice > 0 && resource.quantity > 0
                ? ` · valoare ${lei(resource.quantity * averagePrice)}`
                : ''}
            </Typography>
            {resource.minimum_quantity > 0 && resource.quantity < resource.minimum_quantity && (
              <Chip size="small" color="error" variant="outlined" label="Sub pragul minim" />
            )}
          </Stack>
        )}
        <IconButton
          aria-label="Închide"
          onClick={onClose}
          sx={{ position: 'absolute', right: 12, top: 12 }}
        >
          <CloseOutlined />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ pt: 0, pb: 3 }}>
        <Stack spacing={2.5}>
          {canUpdate && (
            <Box sx={{ p: 2, borderRadius: '14px', bgcolor: '#f5f8f5' }}>
              <Typography sx={{ fontWeight: 700, mb: 1.5 }}>Înregistrează o mișcare</Typography>
              <Stack spacing={1.5}>
                <Box>
                  <ToggleButtonGroup
                    exclusive
                    size="small"
                    color="primary"
                    value={reason}
                    onChange={(_, next: ManualStockMovementReason | null) => changeReason(next)}
                    aria-label="Motivul mișcării"
                    sx={{ flexWrap: 'wrap' }}
                  >
                    {manualStockMovementReasons.map((value) => (
                      <ToggleButton key={value} value={value}>
                        {stockMovementReasonMeta[value].label}
                      </ToggleButton>
                    ))}
                  </ToggleButtonGroup>
                  <Typography sx={{ color: 'text.secondary', fontSize: '0.78rem', mt: 0.5 }}>
                    {stockMovementReasonMeta[reason].hint}
                  </Typography>
                </Box>
                <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
                  <TextField
                    size="small"
                    label={
                      reason === 'inventory' ? `Nivel numărat (${unit})` : `Cantitate (${unit})`
                    }
                    value={form.quantity}
                    onChange={(event) => setField('quantity')(event.target.value)}
                    slotProps={{ htmlInput: { inputMode: 'decimal' } }}
                    error={belowZero}
                    helperText={
                      afterQuantity == null
                        ? ' '
                        : `Stoc după mișcare: ${quantityFormat.format(afterQuantity)} ${unit}`
                    }
                    fullWidth
                  />
                  {hasDocumentPrice(reason) && (
                    <TextField
                      size="small"
                      required
                      label={`${priceLabel} (lei / ${unit})`}
                      value={form.unitPrice}
                      onChange={(event) => setField('unitPrice')(event.target.value)}
                      slotProps={{ htmlInput: { inputMode: 'decimal' } }}
                      helperText={
                        newAverage != null
                          ? `Preț mediu după achiziție: ${lei(newAverage)} / ${unit}`
                          : saleCost != null
                            ? `Cost la prețul mediu: ${lei(saleCost)}`
                            : ' '
                      }
                      fullWidth
                    />
                  )}
                  <TextField
                    size="small"
                    type="date"
                    label="Data"
                    value={form.operationDate || today}
                    onChange={(event) => setField('operationDate')(event.target.value)}
                    slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: today } }}
                    helperText="Data din document"
                    fullWidth
                  />
                </Stack>
                {hasDocumentPrice(reason) && (
                  <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
                    <TextField
                      size="small"
                      label={partnerLabel}
                      value={form.counterparty}
                      onChange={(event) => setField('counterparty')(event.target.value)}
                      slotProps={{ htmlInput: { maxLength: 200 } }}
                      fullWidth
                    />
                    <TextField
                      size="small"
                      label="Nr. document"
                      placeholder={reason === 'purchase' ? 'ex. factura 1182' : 'ex. contract 45'}
                      value={form.documentNumber}
                      onChange={(event) => setField('documentNumber')(event.target.value)}
                      slotProps={{ htmlInput: { maxLength: 100 } }}
                      fullWidth
                    />
                  </Stack>
                )}
                {reason === 'harvest' && hasCrops && (
                  <TextField
                    select
                    size="small"
                    label="Cultură pe teren (opțional)"
                    value={form.fieldCropId}
                    onChange={(event) => setField('fieldCropId')(event.target.value)}
                    helperText="Pentru produse secundare: paie, furaj"
                    fullWidth
                  >
                    <MenuItem value="">
                      <em>Fără cultură</em>
                    </MenuItem>
                    {openCrops.length > 0 && <ListSubheader>Deschise</ListSubheader>}
                    {openCrops.map((fc) => (
                      <MenuItem key={fc.id} value={String(fc.id)}>
                        {fc.crop_name} · {fc.field_name} · {fc.season_name}
                      </MenuItem>
                    ))}
                    {closedCrops.length > 0 && <ListSubheader>Închise</ListSubheader>}
                    {closedCrops.map((fc) => (
                      <MenuItem key={fc.id} value={String(fc.id)}>
                        {fc.crop_name} · {fc.field_name} · {fc.season_name}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
                <Stack
                  direction={{ xs: 'column', md: 'row' }}
                  spacing={1.5}
                  sx={{ alignItems: { md: 'flex-start' } }}
                >
                  <TextField
                    size="small"
                    label="Observații"
                    placeholder={reason === 'inventory' ? 'ex. inventar 15.10' : ''}
                    value={form.notes}
                    onChange={(event) => setField('notes')(event.target.value)}
                    fullWidth
                  />
                  <Button
                    variant="contained"
                    onClick={submit}
                    disabled={createMovement.isPending || belowZero}
                    sx={{ flexShrink: 0, minWidth: 120 }}
                  >
                    {createMovement.isPending ? 'Se salvează...' : 'Salvează'}
                  </Button>
                </Stack>
                {saleTotal != null && saleCost != null && (
                  <Alert severity="info" sx={{ py: 0 }}>
                    Vânzare: {lei(saleTotal)} · cost la prețul mediu: {lei(saleCost)} · marjă:{' '}
                    {lei(saleTotal - saleCost)}
                  </Alert>
                )}
                {belowZero && (
                  <Alert severity="error" sx={{ py: 0 }}>
                    Ieșirea depășește stocul curent ({quantityFormat.format(currentQuantity)} {unit}
                    ).
                  </Alert>
                )}
                {belowMinimum && (
                  <Alert severity="warning" sx={{ py: 0 }}>
                    După mișcare, stocul scade sub pragul minim (
                    {quantityFormat.format(resource!.minimum_quantity)} {unit}).
                  </Alert>
                )}
              </Stack>
              {error && (
                <Alert severity="error" sx={{ mt: 1.5 }}>
                  {error}
                </Alert>
              )}
            </Box>
          )}

          <Box>
            <Typography sx={{ fontWeight: 700, mb: 1 }}>Istoric</Typography>
            {isPending ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
                <CircularProgress size={24} />
              </Box>
            ) : isError ? (
              <Alert severity="error">Nu am putut încărca istoricul mișcărilor.</Alert>
            ) : (movements ?? []).length === 0 ? (
              <Typography
                sx={{ color: 'text.secondary', fontSize: '0.85rem', py: 2, textAlign: 'center' }}
              >
                Nu există mișcări înregistrate pentru această resursă.
              </Typography>
            ) : (
              <Box sx={{ overflow: 'auto', maxHeight: 360 }}>
                <ResponsiveTable size="small" stickyHeader>
                  <TableHead>
                    <TableRow>
                      <TableCell>Data</TableCell>
                      <TableCell>Motiv</TableCell>
                      <TableCell align="right">Variație</TableCell>
                      <TableCell align="right">Rămas</TableCell>
                      <TableCell align="right">Preț (lei / {unit})</TableCell>
                      <TableCell align="right">Valoare (lei)</TableCell>
                      <TableCell>Partener / sursă</TableCell>
                      <TableCell>Document</TableCell>
                      <TableCell>Observații</TableCell>
                      {canUpdate && <TableCell align="right">Acțiuni</TableCell>}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {(movements ?? []).map((movement) => {
                      const meta = stockMovementReasonMeta[movement.reason]
                      const margin = movement.reason === 'sale' ? saleMargin(movement) : null
                      return (
                        <TableRow key={movement.id} hover>
                          <TableCell sx={{ whiteSpace: 'nowrap' }}>
                            {formatIsoDay(movement.operation_date)}
                          </TableCell>
                          <TableCell>
                            <Stack spacing={0.5} sx={{ alignItems: 'flex-start' }}>
                              <Chip
                                size="small"
                                color={meta?.color ?? 'default'}
                                variant={movement.reversal_of_id ? 'outlined' : 'filled'}
                                label={
                                  movement.reversal_of_id
                                    ? `Anulare ${movement.reason_label.toLowerCase()}`
                                    : movement.reason_label
                                }
                              />
                              {movement.reversed_by_id && (
                                <Typography sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>
                                  anulată
                                </Typography>
                              )}
                            </Stack>
                          </TableCell>
                          <TableCell
                            align="right"
                            sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}
                          >
                            {formatQuantity(movement.quantity_delta)} {movement.unit}
                          </TableCell>
                          <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                            {quantityFormat.format(movement.resulting_quantity)}
                          </TableCell>
                          <TableCell
                            align="right"
                            sx={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}
                          >
                            {movement.reason === 'sale' && movement.document_unit_price != null ? (
                              <Tooltip
                                title={`Cost la prețul mediu: ${movement.unit_cost == null ? '-' : moneyFormat.format(movement.unit_cost)}`}
                              >
                                <span>{moneyFormat.format(movement.document_unit_price)}</span>
                              </Tooltip>
                            ) : movement.unit_cost == null ? (
                              '-'
                            ) : (
                              moneyFormat.format(movement.unit_cost)
                            )}
                          </TableCell>
                          <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                            {movement.reason === 'sale' && movement.document_total != null ? (
                              <>
                                {moneyFormat.format(movement.document_total)}
                                {margin != null && (
                                  <Typography
                                    component="span"
                                    sx={{
                                      display: 'block',
                                      fontSize: '0.72rem',
                                      color: 'text.secondary',
                                    }}
                                  >
                                    marjă {moneyFormat.format(margin)}
                                  </Typography>
                                )}
                              </>
                            ) : movement.total_cost == null ? (
                              '-'
                            ) : (
                              moneyFormat.format(movement.total_cost)
                            )}
                          </TableCell>
                          <TableCell sx={{ maxWidth: 200, whiteSpace: 'normal' }}>
                            {movementSource(movement)}
                          </TableCell>
                          <TableCell sx={{ whiteSpace: 'nowrap' }}>
                            {movement.document_number || '-'}
                          </TableCell>
                          <TableCell sx={{ maxWidth: 220, whiteSpace: 'normal' }}>
                            {movement.notes || '-'}
                          </TableCell>
                          {canUpdate && (
                            <TableCell align="right">
                              {canReverse(movement) && (
                                <Tooltip title={`Anulează ${reversibleNoun(movement.reason)}`}>
                                  <IconButton
                                    size="small"
                                    aria-label={`Anulează ${reversibleNoun(movement.reason)}`}
                                    onClick={() => setToReverse(movement)}
                                  >
                                    <UndoOutlined fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                              )}
                            </TableCell>
                          )}
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </ResponsiveTable>
              </Box>
            )}
            <TablePaginationBar pagination={pagination} total={movementsPage?.total} />
          </Box>
        </Stack>
      </DialogContent>
      <ModalConfirmAction
        open={toReverse != null}
        title={`Anulezi ${toReverse ? reversibleNoun(toReverse.reason) : ''}?`}
        description={
          toReverse
            ? `Se înregistrează mișcarea inversă: ${quantityFormat.format(Math.abs(toReverse.quantity_delta))} ${unit}${toReverse.document_number ? `, documentul ${toReverse.document_number}` : ''}. Originalul rămâne în istoric, iar prețul mediu se recalculează.`
            : ''
        }
        confirmText="Anulează mișcarea"
        cancelText="Renunță"
        loading={reverseMovement.isPending}
        onClose={() => setToReverse(null)}
        onConfirm={confirmReverse}
      />
    </Dialog>
  )
}
