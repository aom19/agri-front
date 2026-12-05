import { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  ListSubheader,
  MenuItem,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import type { Resource } from '../../api/resource.api'
import type { ManualStockMovementReason } from '../../api/stockMovement.api'
import { useFieldCrops } from '../../hooks/useCrops'
import { useCreateStockMovement } from '../../hooks/useStockMovements'
import { resourceUnitLabel } from '../../schemas/resource.schema'
import { useNotificationStore } from '../../store/notification.store'
import { getApiErrorMessage } from '../../utils/getApiErrorMessage'
import {
  formatLei,
  formatStockQuantity,
  hasDocumentPrice,
  manualStockMovementReasons,
  parseDecimal,
  resultingQuantity,
  stockMovementReasonMeta,
  todayISO,
  weightedAverage,
} from '../../utils/stockMovements'

type StockMovementFormProps = {
  resource: Resource
  /** Motivele oferite, în ordinea butoanelor; cu unul singur, butoanele lipsesc. */
  reasons?: ManualStockMovementReason[]
  initialReason?: ManualStockMovementReason
  /** După o mișcare înregistrată (ex. închiderea ferestrei de achiziție rapidă). */
  onSaved?: () => void
}

const emptyForm = {
  quantity: '',
  unitPrice: '',
  operationDate: '',
  counterparty: '',
  documentNumber: '',
  notes: '',
  fieldCropId: '',
}

/**
 * Formularul unei mișcări de stoc pe o resursă: achiziție, vânzare, consum, recoltă sau inventar,
 * cu previzualizarea calculată ca în API (stocul după mișcare, prețul mediu nou, marja vânzării).
 */
export default function StockMovementForm({
  resource,
  reasons = manualStockMovementReasons,
  initialReason,
  onSaved,
}: StockMovementFormProps) {
  const show = useNotificationStore((state) => state.show)
  const createMovement = useCreateStockMovement()
  const [reason, setReason] = useState<ManualStockMovementReason>(initialReason ?? reasons[0])
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState<string | null>(null)
  const today = todayISO()
  const unit = resourceUnitLabel(resource.unit)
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

  const currentQuantity = resource.quantity
  const averagePrice = resource.price_per_unit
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
      setError(`Ieșirea depășește stocul curent (${formatStockQuantity(currentQuantity)} ${unit}).`)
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
        resource_id: resource.id,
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
          onSaved?.()
        },
        onError: (mutationError) =>
          setError(getApiErrorMessage(mutationError, 'Nu am putut înregistra mișcarea.')),
      }
    )
  }

  const priceLabel = reason === 'purchase' ? 'Preț de cumpărare' : 'Preț de vânzare'
  const partnerLabel = reason === 'purchase' ? 'Furnizor' : 'Client'

  return (
    <Box>
      <Stack spacing={1.5}>
        <Box>
          {reasons.length > 1 && (
            <ToggleButtonGroup
              exclusive
              size="small"
              color="primary"
              value={reason}
              onChange={(_, next: ManualStockMovementReason | null) => changeReason(next)}
              aria-label="Motivul mișcării"
              sx={{ flexWrap: 'wrap' }}
            >
              {reasons.map((value) => (
                <ToggleButton key={value} value={value}>
                  {stockMovementReasonMeta[value].label}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          )}
          <Typography sx={{ color: 'text.secondary', fontSize: '0.78rem', mt: 0.5 }}>
            {stockMovementReasonMeta[reason].hint}
          </Typography>
        </Box>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
          <TextField
            size="small"
            label={reason === 'inventory' ? `Nivel numărat (${unit})` : `Cantitate (${unit})`}
            value={form.quantity}
            onChange={(event) => setField('quantity')(event.target.value)}
            slotProps={{ htmlInput: { inputMode: 'decimal' } }}
            error={belowZero}
            helperText={
              afterQuantity == null
                ? ' '
                : `Stoc după mișcare: ${formatStockQuantity(afterQuantity)} ${unit}`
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
                  ? `Preț mediu după achiziție: ${formatLei(newAverage)} / ${unit}`
                  : saleCost != null
                    ? `Cost la prețul mediu: ${formatLei(saleCost)}`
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
            Vânzare: {formatLei(saleTotal)} · cost la prețul mediu: {formatLei(saleCost)} · marjă:{' '}
            {formatLei(saleTotal - saleCost)}
          </Alert>
        )}
        {belowZero && (
          <Alert severity="error" sx={{ py: 0 }}>
            Ieșirea depășește stocul curent ({formatStockQuantity(currentQuantity)} {unit}).
          </Alert>
        )}
        {belowMinimum && (
          <Alert severity="warning" sx={{ py: 0 }}>
            După mișcare, stocul scade sub pragul minim (
            {formatStockQuantity(resource.minimum_quantity)} {unit}).
          </Alert>
        )}
      </Stack>
      {error && (
        <Alert severity="error" sx={{ mt: 1.5 }}>
          {error}
        </Alert>
      )}
    </Box>
  )
}
