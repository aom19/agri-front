import { useState } from 'react'
import { CloseOutlined, ExpandMoreOutlined, TaskAltOutlined } from '@mui/icons-material'
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Stack,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import type {
  FieldOperation,
  FieldOperationCompletionPayload,
  FieldOperationResourceUsage,
} from '../../../api/fieldOperation.api'
import {
  useCompleteFieldOperation,
  useConsumptionEstimate,
} from '../../../hooks/useFieldOperations'
import { useHasPermission } from '../../../hooks/usePermissions'
import { useNotificationStore } from '../../../store/notification.store'
import { getApiErrorMessage } from '../../../utils/getApiErrorMessage'
import { formatQuantity, toNumber } from '../completion.helpers'
import { CREW_ROLE_LABELS } from '../crews'
import { formatHours } from '../schedule'
import { isQueued, offlineLabel, QUEUED_MESSAGE } from '../../../offline/offlineActions'
import ResponsiveTable from '../../../components/ResponsiveTable'
import HarvestFields from './HarvestFields'
import SeedingSection from './SeedingSection'

type CompleteOperationDialogProps = {
  open: boolean
  operation: FieldOperation
  onClose: () => void
}

export default function CompleteOperationDialog({
  open,
  operation,
  onClose,
}: CompleteOperationDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      {open && <CompleteOperationForm operation={operation} onClose={onClose} />}
    </Dialog>
  )
}

type CompleteOperationFormProps = {
  operation: FieldOperation
  onClose: () => void
}

// Finalizarea e un buton și, opțional, observațiile (T63): orele vin din zilele de lucru,
// suprafața e toată cea planificată, combustibilul din alimentări, iar resursele se scad după
// normă. Lista resurselor e restrânsă; o ajustează doar cine are drept de scriere pe stocuri.
// Formularul e montat doar cât timp dialogul e deschis, deci pornește mereu cu valori curate.
function CompleteOperationForm({ operation, onClose }: CompleteOperationFormProps) {
  const show = useNotificationStore((state) => state.show)
  const complete = useCompleteFieldOperation()
  const canAdjustStock = useHasPermission('resources:write')
  const canChangeVariety = useHasPermission('crops:write')
  const canAdjustHours = useHasPermission('field_operations:write')

  const [notes, setNotes] = useState('')
  const [showResources, setShowResources] = useState(false)
  const [consume, setConsume] = useState(true)
  const [overrides, setOverrides] = useState<Record<number, string>>({})
  // la semănat: sămânța aleasă în locul celei din normă (null = cea din normă, dacă există)
  const [chosenSeed, setChosenSeed] = useState<number | null>(null)
  const [seedQuantity, setSeedQuantity] = useState('')
  const [replaceVariety, setReplaceVariety] = useState(false)
  // orele utilajelor de sprijin, pe id-ul echipajului; gol = orele lucrării
  const [showCrewHours, setShowCrewHours] = useState(false)
  const [crewHours, setCrewHours] = useState<Record<number, string>>({})
  // la recoltat: producția lucrării; gol = se trece mai târziu
  const [harvestQuantity, setHarvestQuantity] = useState('')
  const [harvestToStock, setHarvestToStock] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const crewsWithMachine = canAdjustHours
    ? (operation.support_crews ?? []).filter((crew) => crew.machine_id)
    : []
  const workedHours = Math.round((operation.worked_hours ?? 0) * 100) / 100
  // estimarea pe suprafața planificată: „Am terminat” = toată suprafața
  const { data: estimate, isPending: estimateLoading } = useConsumptionEstimate(operation.id, null)
  const seeding = estimate?.seeding
  const harvest = estimate?.harvest
  const normSeed = seeding?.seed_resource_id ?? null
  const seedId = chosenSeed ?? normSeed
  const seed = seeding?.seeds.find((option) => option.resource_id === seedId)
  // sămânța aleasă ia locul celei din normă, în aceeași cantitate
  const rows = (estimate?.items ?? []).map((row) =>
    seed && row.resource_id === normSeed
      ? { ...row, resource_id: seed.resource_id, resource_name: seed.name }
      : row
  )
  const hasSeedNorm = rows.some((row) => row.category === 'seed')
  const seedRow = rows.find((row) => row.resource_id === seedId)
  const handleSeedChange = (next: number | null) => {
    setChosenSeed(next === normSeed ? null : next)
    setReplaceVariety(false)
    // cantitatea corectată rămâne a seminței alese
    if (seedId != null && next != null && overrides[seedId] != null) {
      const { [seedId]: value, ...rest } = overrides
      setOverrides({ ...rest, [next]: value })
    }
  }
  const area = estimate?.area_ha ?? operation.area_planned_ha

  const buildPayload = (): FieldOperationCompletionPayload | null => {
    const payload: FieldOperationCompletionPayload = { notes }
    if (canAdjustStock && (!consume || Object.keys(overrides).length > 0)) {
      const resources: FieldOperationResourceUsage[] = []
      if (consume) {
        for (const [resourceId, value] of Object.entries(overrides)) {
          const quantity = toNumber(value)
          if (quantity == null || quantity < 0) {
            setError('Cantitățile consumate trebuie să fie numere pozitive.')
            return null
          }
          resources.push({ resource_id: Number(resourceId), quantity })
        }
      }
      payload.consume_from_template = consume
      payload.resources = resources
    }
    if (canAdjustStock && chosenSeed != null) {
      if (normSeed != null) {
        payload.seed_resource_id = chosenSeed
      } else if (consume) {
        // fără normă, sămânța se scade cu cantitatea scrisă
        const quantity = toNumber(seedQuantity)
        if (quantity == null || quantity <= 0) {
          setError('Scrie cantitatea de sămânță folosită.')
          return null
        }
        payload.consume_from_template = true
        payload.resources = [...(payload.resources ?? []), { resource_id: chosenSeed, quantity }]
      }
    }
    if (canChangeVariety && replaceVariety) payload.replace_variety = true
    if (canChangeVariety && harvest && harvestQuantity.trim() !== '') {
      const quantity = toNumber(harvestQuantity)
      if (quantity == null || quantity < 0) {
        setError('Producția trebuie să fie un număr pozitiv.')
        return null
      }
      payload.harvest_quantity = quantity
      payload.harvest_to_stock = harvestToStock
    }
    const crewHoursPayload: { crew_id: number; machine_hours: number }[] = []
    for (const [crewId, value] of Object.entries(crewHours)) {
      if (value.trim() === '') continue
      const crewValue = toNumber(value)
      if (crewValue == null || crewValue < 0) {
        setError('Orele utilajelor de sprijin trebuie să fie numere pozitive.')
        return null
      }
      crewHoursPayload.push({ crew_id: Number(crewId), machine_hours: crewValue })
    }
    if (crewHoursPayload.length > 0) payload.crew_hours = crewHoursPayload
    return payload
  }

  const handleSubmit = () => {
    const payload = buildPayload()
    if (!payload) return
    setError(null)
    complete.mutate(
      { id: operation.id, payload, label: offlineLabel('Am terminat', operation) },
      {
        onSuccess: (result) => {
          if (isQueued(result)) {
            show(QUEUED_MESSAGE, 'warning')
            onClose()
            return
          }
          show(
            result.movements.length > 0
              ? result.movements.length === 1
                ? 'Lucrarea a fost finalizată. O resursă a fost scăzută din stoc.'
                : `Lucrarea a fost finalizată. ${result.movements.length} resurse au fost scăzute din stoc.`
              : 'Lucrarea a fost finalizată.',
            'success'
          )
          onClose()
        },
        onError: (mutationError) => {
          setError(getApiErrorMessage(mutationError, 'Nu am putut finaliza lucrarea.'))
        },
      }
    )
  }

  const summary = [
    workedHours > 0 ? `${formatHours(workedHours)} lucrate` : null,
    area != null ? `${formatQuantity(area)} ha` : null,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <>
      <DialogTitle component="div" sx={{ pr: 6 }}>
        <Typography sx={{ color: 'text.secondary', fontSize: '0.78rem', fontWeight: 700 }}>
          Finalizare lucrare
        </Typography>
        <Typography sx={{ fontWeight: 900, fontSize: '1.35rem' }}>
          {operation.operation_type_name} · {operation.field_name}
        </Typography>
        <IconButton
          aria-label="Închide"
          onClick={onClose}
          sx={{ position: 'absolute', right: 12, top: 12 }}
        >
          <CloseOutlined />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ pt: 0 }}>
        <Stack spacing={2}>
          <Box>
            {summary && <Typography sx={{ fontWeight: 800 }}>{summary}</Typography>}
            <Typography sx={{ color: 'text.secondary', fontSize: '0.85rem' }}>
              {harvest && canChangeVariety
                ? 'Completează doar producția: orele'
                : 'Nu e nimic de completat: orele'}{' '}
              vin din zilele de lucru, suprafața e toată cea planificată, iar motorina din
              alimentări.
            </Typography>
          </Box>
          {seeding && (
            <SeedingSection
              seeding={seeding}
              hasSeedNorm={hasSeedNorm}
              seedId={seedId}
              quantity={
                seedRow
                  ? toNumber(overrides[seedRow.resource_id] ?? String(seedRow.quantity))
                  : toNumber(seedQuantity)
              }
              manualQuantity={seedQuantity}
              consume={consume}
              replaceVariety={replaceVariety}
              canChooseSeed={canAdjustStock}
              canChangeVariety={canChangeVariety}
              onSeedChange={handleSeedChange}
              onManualQuantityChange={setSeedQuantity}
              onReplaceVarietyChange={setReplaceVariety}
            />
          )}
          {harvest &&
            (canChangeVariety ? (
              <HarvestFields
                harvest={harvest}
                quantity={harvestQuantity}
                toStock={harvestToStock}
                optional
                onQuantityChange={setHarvestQuantity}
                onToStockChange={setHarvestToStock}
              />
            ) : (
              <Typography sx={{ fontSize: '0.85rem' }}>
                Producția o trece managerul, după cântărire. Dacă o știi, scrie-o la observații.
              </Typography>
            ))}
          <TextField
            label="Observații (opțional)"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            size="small"
            fullWidth
            multiline
            minRows={2}
          />

          {estimateLoading ? (
            <Stack
              direction="row"
              spacing={1}
              sx={{ alignItems: 'center', color: 'text.secondary' }}
            >
              <CircularProgress size={16} />
              <Typography sx={{ fontSize: '0.85rem' }}>Se calculează consumul...</Typography>
            </Stack>
          ) : (
            rows.length > 0 && (
              <Box>
                <Button
                  size="small"
                  onClick={() => setShowResources((value) => !value)}
                  aria-expanded={showResources}
                  endIcon={
                    <ExpandMoreOutlined
                      sx={{ transform: showResources ? 'rotate(180deg)' : 'none' }}
                    />
                  }
                  sx={{ px: 0, fontWeight: 800 }}
                >
                  {consume
                    ? `Se scad din stoc ${rows.length} ${rows.length === 1 ? 'resursă' : 'resurse'}, după normă`
                    : 'Nu se scade nimic din stoc'}
                </Button>
                <Collapse in={showResources}>
                  <Stack spacing={1} sx={{ pt: 1 }}>
                    {canAdjustStock && (
                      <FormControlLabel
                        control={
                          <Checkbox
                            checked={consume}
                            onChange={(event) => setConsume(event.target.checked)}
                          />
                        }
                        label="Scade din stoc resursele consumate"
                      />
                    )}
                    <ResponsiveTable size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Resursă</TableCell>
                          <TableCell align="right">Normă / ha</TableCell>
                          <TableCell align="right" sx={{ width: canAdjustStock ? 200 : 'auto' }}>
                            Cantitate
                          </TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {rows.map((row) => {
                          const override = overrides[row.resource_id]
                          return (
                            <TableRow key={row.resource_id}>
                              <TableCell>{row.resource_name}</TableCell>
                              <TableCell align="right">
                                {formatQuantity(row.quantity_per_unit)} {row.unit}
                              </TableCell>
                              <TableCell align="right">
                                {canAdjustStock ? (
                                  <TextField
                                    value={override ?? String(row.quantity)}
                                    onChange={(event) =>
                                      setOverrides((current) => ({
                                        ...current,
                                        [row.resource_id]: event.target.value,
                                      }))
                                    }
                                    size="small"
                                    disabled={!consume}
                                    helperText={
                                      override == null
                                        ? undefined
                                        : `normă: ${formatQuantity(row.quantity)}`
                                    }
                                    slotProps={{
                                      htmlInput: {
                                        inputMode: 'decimal',
                                        style: { textAlign: 'right' },
                                        'aria-label': `Cantitate consumată ${row.resource_name}`,
                                      },
                                      input: {
                                        startAdornment:
                                          override == null ? (
                                            <Chip label="normă" size="small" sx={{ mr: 1 }} />
                                          ) : undefined,
                                      },
                                    }}
                                  />
                                ) : (
                                  `${formatQuantity(row.quantity)} ${row.unit}`
                                )}
                              </TableCell>
                            </TableRow>
                          )
                        })}
                      </TableBody>
                    </ResponsiveTable>
                    <Typography sx={{ color: 'text.secondary', fontSize: '0.78rem' }}>
                      {canAdjustStock
                        ? 'Norma × suprafața planificată. Scade o cantitate dacă a rămas ceva nefolosit.'
                        : 'Norma × suprafața planificată. Dacă a rămas ceva nefolosit, spune-i managerului.'}
                    </Typography>
                  </Stack>
                </Collapse>
              </Box>
            )
          )}

          {crewsWithMachine.length > 0 && (
            <Box component="section" aria-label="Orele echipajelor de sprijin">
              <Button
                size="small"
                onClick={() => setShowCrewHours((value) => !value)}
                aria-expanded={showCrewHours}
                endIcon={
                  <ExpandMoreOutlined
                    sx={{ transform: showCrewHours ? 'rotate(180deg)' : 'none' }}
                  />
                }
                sx={{ px: 0, fontWeight: 800 }}
              >
                Orele utilajelor de sprijin
              </Button>
              <Collapse in={showCrewHours}>
                <Typography sx={{ color: 'text.secondary', fontSize: '0.8rem', mb: 1 }}>
                  Implicit au orele lucrării, din zilele de lucru. Completează doar dacă un utilaj a
                  lucrat mai puțin sau mai mult.
                </Typography>
                <Box
                  sx={{
                    display: 'grid',
                    gap: 1.5,
                    gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                  }}
                >
                  {crewsWithMachine.map((crew) => (
                    <TextField
                      key={crew.id}
                      label={`Ore ${crew.machine_name ?? 'utilaj'}`}
                      value={crewHours[crew.id] ?? ''}
                      onChange={(event) =>
                        setCrewHours((current) => ({ ...current, [crew.id]: event.target.value }))
                      }
                      placeholder={workedHours > 0 ? String(workedHours) : undefined}
                      size="small"
                      fullWidth
                      slotProps={{ htmlInput: { inputMode: 'decimal' } }}
                      helperText={`${CREW_ROLE_LABELS[crew.role]}${crew.operator_name ? ` · ${crew.operator_name}` : ''}`}
                    />
                  ))}
                </Box>
              </Collapse>
            </Box>
          )}

          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions
        sx={{ px: 3, pb: 2.5, flexDirection: { xs: 'column-reverse', sm: 'row' }, gap: 1 }}
      >
        <Button
          onClick={onClose}
          disabled={complete.isPending}
          sx={{ width: { xs: '100%', sm: 'auto' } }}
        >
          Renunță
        </Button>
        <Button
          variant="contained"
          size="large"
          startIcon={<TaskAltOutlined />}
          onClick={handleSubmit}
          disabled={complete.isPending}
          sx={{
            width: { xs: '100%', sm: 'auto' },
            ml: { xs: '0 !important', sm: 1 },
            fontWeight: 900,
          }}
        >
          {complete.isPending ? 'Se finalizează...' : 'Finalizează lucrarea'}
        </Button>
      </DialogActions>
    </>
  )
}
