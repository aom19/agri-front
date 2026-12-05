import { useState } from 'react'
import { AddOutlined, CloseOutlined, DeleteOutlined } from '@mui/icons-material'
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Card,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import type { Resource } from '../../../api/resource.api'
import { useResources } from '../../../hooks/useResources'
import { useCreateStockBatch, useStockFilterOptions } from '../../../hooks/useStockMovements'
import { resourceUnitLabel } from '../../../schemas/resource.schema'
import { useNotificationStore } from '../../../store/notification.store'
import { getApiErrorMessage } from '../../../utils/getApiErrorMessage'
import {
  formatLei,
  formatMoney,
  formatStockQuantity,
  parseDecimal,
  previewDocumentLines,
  todayISO,
} from '../../../utils/stockMovements'

type DocumentReason = 'purchase' | 'sale'

type DocumentDialogProps = {
  /** Achiziție sau vânzare; null = închisă. */
  reason: DocumentReason | null
  onClose: () => void
}

type LineState = { key: number; resource: Resource | null; quantity: string; price: string }

const numberOrNull = (value: string) => {
  if (value.trim() === '') return null
  const parsed = parseDecimal(value)
  return Number.isFinite(parsed) ? parsed : null
}

/**
 * O factură de achiziție sau de vânzare cu unul sau mai multe produse: data, partenerul și
 * numărul documentului sunt comune, fiecare linie e o resursă. Se înregistrează toate liniile
 * sau niciuna. Achiziția arată prețul mediu nou; vânzarea nu poate depăși stocul și arată marja.
 */
export default function DocumentDialog({ reason, onClose }: DocumentDialogProps) {
  if (!reason) return null
  return <DocumentDialogContent reason={reason} onClose={onClose} />
}

let nextKey = 1
const newLine = (): LineState => ({ key: nextKey++, resource: null, quantity: '', price: '' })

function DocumentDialogContent({
  reason,
  onClose,
}: {
  reason: DocumentReason
  onClose: () => void
}) {
  const show = useNotificationStore((state) => state.show)
  const createBatch = useCreateStockBatch()
  const { data: resources } = useResources()
  const { data: options } = useStockFilterOptions(reason)
  const today = todayISO()
  const [date, setDate] = useState(today)
  const [partner, setPartner] = useState('')
  const [documentNumber, setDocumentNumber] = useState('')
  const [lines, setLines] = useState<LineState[]>(() => [newLine()])
  const [error, setError] = useState<string | null>(null)
  const isPurchase = reason === 'purchase'

  const byId = new Map((resources ?? []).map((resource) => [resource.id, resource]))
  const previews = previewDocumentLines(
    reason,
    lines.map((line) => ({
      resourceId: line.resource?.id ?? null,
      quantity: numberOrNull(line.quantity),
      price: numberOrNull(line.price),
    })),
    byId
  )
  const documentTotal = previews.reduce((sum, preview) => sum + (preview.total ?? 0), 0)
  const documentCost = previews.reduce((sum, preview) => sum + (preview.cost ?? 0), 0)
  const anyInsufficient = previews.some((preview) => preview.insufficient)

  const updateLine = (key: number, patch: Partial<LineState>) =>
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)))

  const submit = () => {
    if (date > today) {
      setError('Data nu poate fi în viitor.')
      return
    }
    const payloadLines = []
    for (const [index, line] of lines.entries()) {
      const quantity = numberOrNull(line.quantity)
      const price = numberOrNull(line.price)
      if (!line.resource) {
        setError(`Linia ${index + 1}: alege resursa.`)
        return
      }
      if (quantity == null || quantity <= 0) {
        setError(`Linia ${index + 1}: cantitatea trebuie să fie pozitivă.`)
        return
      }
      if (price == null || price < 0) {
        setError(
          `Linia ${index + 1}: introdu prețul ${isPurchase ? 'de cumpărare' : 'de vânzare'}.`
        )
        return
      }
      payloadLines.push({ resource_id: line.resource.id, quantity, unit_price: price })
    }
    if (anyInsufficient) {
      setError('Vânzarea depășește stocul pe cel puțin o linie.')
      return
    }
    setError(null)
    createBatch.mutate(
      {
        reason,
        operation_date: date,
        counterparty: partner.trim(),
        document_number: documentNumber.trim(),
        lines: payloadLines,
      },
      {
        onSuccess: (items) => {
          show(
            `${isPurchase ? 'Achiziția' : 'Vânzarea'} a fost înregistrată (${items.length} ${items.length === 1 ? 'produs' : 'produse'}).`,
            'success'
          )
          onClose()
        },
        onError: (mutationError) =>
          setError(getApiErrorMessage(mutationError, 'Nu am putut înregistra documentul.')),
      }
    )
  }

  const close = () => {
    if (!createBatch.isPending) onClose()
  }

  return (
    <Dialog open onClose={close} fullWidth maxWidth="md">
      <DialogTitle sx={{ pr: 6 }}>
        {isPurchase ? 'Achiziție nouă' : 'Vânzare nouă'}
        <IconButton
          aria-label="Închide"
          onClick={close}
          sx={{ position: 'absolute', right: 12, top: 12 }}
        >
          <CloseOutlined />
        </IconButton>
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 0.5 }}>
          <Box
            sx={{
              display: 'grid',
              gap: 1.5,
              gridTemplateColumns: { xs: '1fr', sm: '160px 1fr 1fr' },
            }}
          >
            <TextField
              size="small"
              type="date"
              label="Data"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: today } }}
            />
            <Autocomplete
              freeSolo
              size="small"
              options={options?.counterparties ?? []}
              inputValue={partner}
              onInputChange={(_, value) => setPartner(value)}
              renderInput={(params) => (
                <TextField {...params} label={isPurchase ? 'Furnizor' : 'Client'} />
              )}
            />
            <TextField
              size="small"
              label="Nr. document"
              placeholder={isPurchase ? 'ex. factura 1182' : 'ex. contract 45'}
              value={documentNumber}
              onChange={(event) => setDocumentNumber(event.target.value)}
              slotProps={{ htmlInput: { maxLength: 100 } }}
            />
          </Box>

          <Typography sx={{ fontWeight: 700 }}>Produse</Typography>
          {lines.map((line, index) => {
            const preview = previews[index]
            const unit = resourceUnitLabel(line.resource?.unit)
            return (
              <Card
                key={line.key}
                variant="outlined"
                sx={{ p: 1.5 }}
                aria-label={`Linia ${index + 1}`}
              >
                <Box
                  sx={{
                    display: 'grid',
                    gap: 1.5,
                    alignItems: 'start',
                    gridTemplateColumns: { xs: '1fr 1fr', md: '2fr 1fr 1fr auto' },
                  }}
                >
                  <Autocomplete
                    size="small"
                    options={resources ?? []}
                    value={line.resource}
                    getOptionLabel={(option) => option.name}
                    isOptionEqualToValue={(option, value) => option.id === value.id}
                    onChange={(_, value) => updateLine(line.key, { resource: value })}
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        label="Resursă"
                        helperText={
                          line.resource
                            ? `Stoc ${formatStockQuantity(line.resource.quantity)} ${unit} · preț mediu ${line.resource.price_per_unit > 0 ? formatMoney(line.resource.price_per_unit) : '–'}`
                            : ' '
                        }
                      />
                    )}
                    sx={{ gridColumn: { xs: '1 / -1', md: 'auto' } }}
                  />
                  <TextField
                    size="small"
                    label={unit ? `Cantitate (${unit})` : 'Cantitate'}
                    value={line.quantity}
                    onChange={(event) => updateLine(line.key, { quantity: event.target.value })}
                    slotProps={{ htmlInput: { inputMode: 'decimal' } }}
                    error={preview.insufficient}
                    helperText={
                      preview.insufficient
                        ? 'Peste stoc'
                        : preview.afterQuantity != null
                          ? `${isPurchase ? 'Stoc după' : 'Rămân'} ${formatStockQuantity(preview.afterQuantity)} ${unit}`
                          : ' '
                    }
                  />
                  <TextField
                    size="small"
                    label={isPurchase ? 'Preț cumpărare (lei)' : 'Preț vânzare (lei)'}
                    value={line.price}
                    onChange={(event) => updateLine(line.key, { price: event.target.value })}
                    slotProps={{ htmlInput: { inputMode: 'decimal' } }}
                    helperText={preview.total != null ? `Total ${formatLei(preview.total)}` : ' '}
                  />
                  <Tooltip title="Șterge linia">
                    <span>
                      <IconButton
                        aria-label={`Șterge linia ${index + 1}`}
                        disabled={lines.length === 1}
                        onClick={() =>
                          setLines((current) => current.filter((l) => l.key !== line.key))
                        }
                        sx={{ mt: 0.25 }}
                      >
                        <DeleteOutlined fontSize="small" />
                      </IconButton>
                    </span>
                  </Tooltip>
                </Box>
                {isPurchase && preview.newAverage != null && line.resource && (
                  <Typography sx={{ fontSize: '0.8rem', color: 'text.secondary', mt: 0.5 }}>
                    Prețul mediu devine {formatMoney(preview.newAverage)} lei / {unit}
                    {line.resource.price_per_unit > 0
                      ? ` (acum ${formatMoney(line.resource.price_per_unit)})`
                      : ''}
                  </Typography>
                )}
                {!isPurchase && preview.cost != null && (
                  <Typography sx={{ fontSize: '0.8rem', color: 'text.secondary', mt: 0.5 }}>
                    Cost la prețul mediu {formatLei(preview.cost)}
                    {preview.margin != null ? ` · marjă ${formatLei(preview.margin)}` : ''}
                  </Typography>
                )}
              </Card>
            )
          })}
          <Button
            startIcon={<AddOutlined />}
            onClick={() => setLines((current) => [...current, newLine()])}
            sx={{ alignSelf: 'flex-start' }}
          >
            Adaugă produs
          </Button>

          <Alert severity={anyInsufficient ? 'error' : 'info'} icon={false}>
            Total document: <strong>{formatLei(documentTotal)}</strong>
            {!isPurchase && (
              <>
                {' · cost la prețul mediu '}
                <strong>{formatLei(documentCost)}</strong>
                {' · marjă '}
                <strong>{formatLei(documentTotal - documentCost)}</strong>
              </>
            )}
          </Alert>
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button color="inherit" onClick={close} disabled={createBatch.isPending}>
          Renunță
        </Button>
        <Button
          variant="contained"
          onClick={submit}
          disabled={createBatch.isPending || anyInsufficient}
        >
          {createBatch.isPending
            ? 'Se salvează...'
            : isPurchase
              ? 'Înregistrează achiziția'
              : 'Înregistrează vânzarea'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
