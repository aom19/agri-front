import { useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { RestartAltOutlined, UndoOutlined } from '@mui/icons-material'
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  IconButton,
  Link,
  MenuItem,
  Stack,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import {
  stockMovementsApi,
  type StockMovement,
  type StockMovementFilter,
} from '../../api/stockMovement.api'
import { useMachines } from '../../hooks/useMachines'
import { useOperators } from '../../hooks/useOperators'
import { usePagedQuery } from '../../hooks/usePagedQuery'
import { usePagination } from '../../hooks/usePagination'
import { useHasPermission } from '../../hooks/usePermissions'
import { useResources } from '../../hooks/useResources'
import {
  STOCK_MOVEMENTS_KEY,
  useReverseStockMovement,
  useStockMovementSummary,
} from '../../hooks/useStockMovements'
import { useUrlFilters } from '../../hooks/useUrlFilters'
import { resourceCategoryOptions, resourceUnitLabel } from '../../schemas/resource.schema'
import { useNotificationStore } from '../../store/notification.store'
import { formatIsoDay } from '../../utils/dateFormat'
import { getApiErrorMessage } from '../../utils/getApiErrorMessage'
import {
  canReverse,
  formatLei,
  formatMoney,
  formatSignedQuantity,
  formatStockQuantity,
  movementReasonLabel,
  reversibleNoun,
  saleMargin,
  stockMovementReasonMeta,
} from '../../utils/stockMovements'
import ModalConfirmAction from '../ModalConfirmAction'
import ResponsiveTable from '../ResponsiveTable'
import TablePaginationBar from '../TablePaginationBar'
import PeriodFilter from './PeriodFilter'
import ListEmptyState from '../ListEmptyState'

/** Cheile filtrelor jurnalului în URL. */
const JOURNAL_FILTER_KEYS = [
  'from',
  'to',
  'resources',
  'reason',
  'operator',
  'machine',
  'category',
] as const

const JOURNAL_REASONS = [
  'purchase',
  'sale',
  'consumption',
  'return',
  'harvest',
  'inventory',
] as const

type StockJournalProps = {
  /** Jurnalul unei singure resurse (pagina resursei): fără filtrele de resursă și categorie. */
  resourceId?: number
}

const toId = (value: string) => (value ? Number(value) : undefined)

/** Legătura mișcării: lucrarea (cu link), cultura sau documentul cu partenerul. */
function MovementLink({ movement }: { movement: StockMovement }) {
  const document = [movement.counterparty, movement.document_number].filter(Boolean).join(' · ')
  return (
    <Box sx={{ minWidth: 0 }}>
      {movement.field_operation_id ? (
        <Link component={RouterLink} to={`/field-operations/${movement.field_operation_id}`}>
          {movement.field_operation_label ?? `Lucrarea #${movement.field_operation_id}`}
        </Link>
      ) : (
        <span>{movement.field_operation_label ?? (document || '–')}</span>
      )}
      {movement.machine_name && (
        <Typography
          component="span"
          sx={{ display: 'block', fontSize: '0.72rem' }}
          color="text.secondary"
        >
          Utilaj: {movement.machine_name}
        </Typography>
      )}
    </Box>
  )
}

/**
 * Jurnalul de magazie: mișcările filtrate (perioadă, resurse, motiv, operator, utilaj,
 * categorie), paginate în API, cu totalurile filtrului sub tabel. Filtrele stau în URL.
 */
export default function StockJournal({ resourceId }: StockJournalProps) {
  const { values, update, reset } = useUrlFilters(JOURNAL_FILTER_KEYS)
  const show = useNotificationStore((state) => state.show)
  const canWrite = useHasPermission('resources:write')
  const canReadOperators = useHasPermission('operators:read')
  const canReadMachines = useHasPermission('machines:read')
  const single = resourceId != null

  const { data: resources } = useResources()
  const { data: operators } = useOperators()
  const { data: machines } = useMachines()

  const filter: StockMovementFilter = {
    resource_id: resourceId,
    resource_ids: single ? undefined : values.resources || undefined,
    reason: values.reason || undefined,
    category: single ? undefined : values.category || undefined,
    operator_id: toId(values.operator),
    machine_id: toId(values.machine),
    from: values.from || undefined,
    to: values.to || undefined,
  }
  const pagination = usePagination(filter)
  const {
    data: page,
    isPending,
    isError,
    isPlaceholderData,
  } = usePagedQuery(STOCK_MOVEMENTS_KEY, stockMovementsApi.listPage, {
    ...filter,
    ...pagination.params,
  })
  const { data: summary } = useStockMovementSummary(filter)
  const reverse = useReverseStockMovement()
  const [toReverse, setToReverse] = useState<StockMovement | null>(null)

  const selectedResourceIds = values.resources
    ? values.resources.split(',').map(Number).filter(Boolean)
    : []
  const selectedResources = (resources ?? []).filter((r) => selectedResourceIds.includes(r.id))
  const movements = page?.items ?? []
  const singleUnit =
    summary && summary.units.length === 1 ? resourceUnitLabel(summary.units[0]) : null
  const hasFilters = JOURNAL_FILTER_KEYS.some((key) => values[key])

  const confirmReverse = () => {
    if (!toReverse) return
    reverse.mutate(
      { id: toReverse.id },
      {
        onSuccess: () => {
          const noun = reversibleNoun(toReverse.reason)
          show(`${noun.charAt(0).toUpperCase()}${noun.slice(1)} a fost anulată.`, 'success')
          setToReverse(null)
        },
        onError: (error) => {
          show(getApiErrorMessage(error, 'Nu am putut anula mișcarea.'), 'error')
          setToReverse(null)
        },
      }
    )
  }

  return (
    <Stack spacing={2}>
      <Card component="section" aria-label="Filtre mișcări" sx={{ p: 2 }}>
        <Stack spacing={1.5}>
          <PeriodFilter
            value={{ from: values.from, to: values.to }}
            onChange={(period) => update(period)}
            presets={['all', 'today', 'week', 'month', 'season']}
          />
          <Box
            sx={{
              display: 'grid',
              gap: 1.5,
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(auto-fill, minmax(190px, 1fr))' },
            }}
          >
            {!single && (
              <Autocomplete
                multiple
                size="small"
                options={resources ?? []}
                value={selectedResources}
                getOptionLabel={(option) => option.name}
                isOptionEqualToValue={(option, value) => option.id === value.id}
                onChange={(_, next) => update({ resources: next.map((r) => r.id).join(',') })}
                renderInput={(params) => <TextField {...params} label="Resurse" />}
                noOptionsText="Nicio resursă"
                limitTags={2}
                sx={{ gridColumn: { sm: 'span 2' } }}
              />
            )}
            <TextField
              select
              size="small"
              label="Motiv"
              value={values.reason}
              onChange={(event) => update({ reason: event.target.value })}
            >
              <MenuItem value="">Toate motivele</MenuItem>
              {JOURNAL_REASONS.map((reason) => (
                <MenuItem key={reason} value={reason}>
                  {stockMovementReasonMeta[reason].label}
                </MenuItem>
              ))}
            </TextField>
            {!single && (
              <TextField
                select
                size="small"
                label="Categorie"
                value={values.category}
                onChange={(event) => update({ category: event.target.value })}
              >
                <MenuItem value="">Toate categoriile</MenuItem>
                {resourceCategoryOptions.map((option) => (
                  <MenuItem key={option.value} value={option.value}>
                    {option.label}
                  </MenuItem>
                ))}
              </TextField>
            )}
            {canReadOperators && (
              <TextField
                select
                size="small"
                label="Operator"
                value={values.operator}
                onChange={(event) => update({ operator: event.target.value })}
              >
                <MenuItem value="">Toți operatorii</MenuItem>
                {(operators ?? []).map((operator) => (
                  <MenuItem key={operator.id} value={String(operator.id)}>
                    {operator.name}
                  </MenuItem>
                ))}
              </TextField>
            )}
            {canReadMachines && (
              <TextField
                select
                size="small"
                label="Utilaj"
                value={values.machine}
                onChange={(event) => update({ machine: event.target.value })}
              >
                <MenuItem value="">Toate utilajele</MenuItem>
                {(machines ?? []).map((machine) => (
                  <MenuItem key={machine.id} value={String(machine.id)}>
                    {machine.name}
                  </MenuItem>
                ))}
              </TextField>
            )}
            {hasFilters && (
              <Button
                size="small"
                startIcon={<RestartAltOutlined />}
                onClick={reset}
                sx={{ justifySelf: 'start', alignSelf: 'center' }}
              >
                Resetează
              </Button>
            )}
          </Box>
        </Stack>
      </Card>

      <Card>
        {isPending ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress size={26} />
          </Box>
        ) : isError ? (
          <Alert severity="error" sx={{ m: 2 }}>
            Nu am putut încărca mișcările.
          </Alert>
        ) : (
          <>
            <Box sx={{ overflowX: 'auto' }}>
              <ResponsiveTable size="small" sx={{ '& .MuiTableCell-root': { px: { sm: 1 } } }}>
                <TableHead>
                  <TableRow>
                    <TableCell>Data</TableCell>
                    {!single && <TableCell>Resursă</TableCell>}
                    <TableCell>Motiv</TableCell>
                    <TableCell align="right">Cantitate</TableCell>
                    <TableCell align="right">Preț (lei)</TableCell>
                    <TableCell align="right">Valoare (lei)</TableCell>
                    <TableCell>Legătură</TableCell>
                    <TableCell>Operator</TableCell>
                    <TableCell>Înregistrat de</TableCell>
                    {canWrite && <TableCell align="right">Acțiuni</TableCell>}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {movements.map((movement) => {
                    const meta = stockMovementReasonMeta[movement.reason]
                    const margin = movement.reason === 'sale' ? saleMargin(movement) : null
                    const isSale =
                      movement.reason === 'sale' && movement.document_unit_price != null
                    return (
                      <TableRow key={movement.id} hover>
                        <TableCell sx={{ whiteSpace: 'nowrap' }}>
                          {formatIsoDay(movement.operation_date)}
                        </TableCell>
                        {!single && (
                          <TableCell>
                            <Link component={RouterLink} to={`/resources/${movement.resource_id}`}>
                              {movement.resource_name}
                            </Link>
                          </TableCell>
                        )}
                        <TableCell>
                          <Stack
                            spacing={0.25}
                            sx={{ alignItems: { xs: 'flex-end', sm: 'flex-start' } }}
                          >
                            <Chip
                              size="small"
                              color={meta?.color ?? 'default'}
                              variant={movement.reversal_of_id ? 'outlined' : 'filled'}
                              label={movementReasonLabel(movement)}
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
                          sx={{
                            fontVariantNumeric: 'tabular-nums',
                            fontWeight: 600,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {formatSignedQuantity(movement.quantity_delta)}{' '}
                          {resourceUnitLabel(movement.unit)}
                        </TableCell>
                        <TableCell
                          align="right"
                          sx={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}
                        >
                          {isSale ? (
                            <Tooltip
                              title={`Cost la prețul mediu: ${movement.unit_cost == null ? '–' : formatMoney(movement.unit_cost)}`}
                            >
                              <span>{formatMoney(movement.document_unit_price!)}</span>
                            </Tooltip>
                          ) : movement.unit_cost == null ? (
                            '–'
                          ) : (
                            formatMoney(movement.unit_cost)
                          )}
                        </TableCell>
                        <TableCell
                          align="right"
                          sx={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}
                        >
                          {isSale && movement.document_total != null ? (
                            <Box>
                              {formatMoney(movement.document_total)}
                              {margin != null && (
                                <Typography
                                  component="span"
                                  sx={{
                                    display: 'block',
                                    fontSize: '0.72rem',
                                    color: 'text.secondary',
                                  }}
                                >
                                  marjă {formatMoney(margin)}
                                </Typography>
                              )}
                            </Box>
                          ) : movement.total_cost == null ? (
                            '–'
                          ) : (
                            formatMoney(movement.total_cost)
                          )}
                        </TableCell>
                        <TableCell sx={{ maxWidth: 240, whiteSpace: 'normal' }}>
                          <MovementLink movement={movement} />
                        </TableCell>
                        <TableCell>{movement.operator_name ?? '–'}</TableCell>
                        <TableCell>{movement.actor_name ?? 'Sistem'}</TableCell>
                        {canWrite && (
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
                  {movements.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={10}>
                        <Box sx={{ py: 3, textAlign: 'center', color: 'text.secondary' }}>
                          <ListEmptyState
                            emptyText="Nu există mișcări de stoc încă."
                            onReset={hasFilters || isPlaceholderData ? reset : undefined}
                          />
                        </Box>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </ResponsiveTable>
            </Box>
            <TablePaginationBar pagination={pagination} total={page?.total} />
          </>
        )}
        {summary && summary.count > 0 && (
          <Box
            aria-label="Totaluri"
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: { xs: 1, sm: 3 },
              px: 2,
              py: 1.5,
              borderTop: 1,
              borderColor: 'divider',
              bgcolor: '#f7faf8',
              fontSize: '0.85rem',
            }}
          >
            <span>
              <strong>{summary.count}</strong> {summary.count === 1 ? 'mișcare' : 'mișcări'}
            </span>
            <span>
              Intrări:{' '}
              <strong>
                {singleUnit ? `${formatStockQuantity(summary.in_quantity)} ${singleUnit} · ` : ''}
                {formatLei(summary.in_value)}
              </strong>
            </span>
            <span>
              Ieșiri:{' '}
              <strong>
                {singleUnit ? `${formatStockQuantity(summary.out_quantity)} ${singleUnit} · ` : ''}
                {formatLei(summary.out_value)}
              </strong>
            </span>
            {!singleUnit && summary.units.length > 1 && (
              <Typography component="span" sx={{ fontSize: '0.78rem', color: 'text.secondary' }}>
                Cantitățile nu se adună: resursele au unități diferite.
              </Typography>
            )}
          </Box>
        )}
      </Card>

      <ModalConfirmAction
        open={toReverse != null}
        title={`Anulezi ${toReverse ? reversibleNoun(toReverse.reason) : ''}?`}
        description={
          toReverse
            ? `Se înregistrează mișcarea inversă: ${formatStockQuantity(Math.abs(toReverse.quantity_delta))} ${resourceUnitLabel(toReverse.unit)} de ${toReverse.resource_name}${toReverse.document_number ? `, documentul ${toReverse.document_number}` : ''}. Originalul rămâne în istoric, iar prețul mediu se recalculează.`
            : ''
        }
        confirmText="Anulează mișcarea"
        cancelText="Renunță"
        loading={reverse.isPending}
        onClose={() => setToReverse(null)}
        onConfirm={confirmReverse}
      />
    </Stack>
  )
}
