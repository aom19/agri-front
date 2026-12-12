import { Fragment, useState, type ReactNode } from 'react'
import { Link as RouterLink, useSearchParams } from 'react-router-dom'
import {
  AddOutlined,
  FileDownloadOutlined,
  RestartAltOutlined,
  UndoOutlined,
} from '@mui/icons-material'
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  Grid,
  IconButton,
  Link,
  MenuItem,
  Stack,
  Tab,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import {
  stockMovementsApi,
  type StockMovement,
  type StockMovementFilter,
} from '../../api/stockMovement.api'
import { ModalConfirmAction } from '../../components'
import ResponsiveTable from '../../components/ResponsiveTable'
import TablePaginationBar from '../../components/TablePaginationBar'
import PeriodFilter from '../../components/stock/PeriodFilter'
import { usePagedQuery } from '../../hooks/usePagedQuery'
import { usePagination } from '../../hooks/usePagination'
import { useHasPermission } from '../../hooks/usePermissions'
import { useResources } from '../../hooks/useResources'
import {
  STOCK_MOVEMENTS_KEY,
  useReverseStockMovement,
  useStockFilterOptions,
  useStockMovementSummary,
} from '../../hooks/useStockMovements'
import { useUrlFilters } from '../../hooks/useUrlFilters'
import { resourceCategoryOptions, resourceUnitLabel } from '../../schemas/resource.schema'
import { useNotificationStore } from '../../store/notification.store'
import { formatIsoDay } from '../../utils/dateFormat'
import { getApiErrorMessage } from '../../utils/getApiErrorMessage'
import {
  averageEffect,
  canReverse,
  formatLei,
  formatMoney,
  formatPercent,
  formatStockQuantity,
  marginPercent,
  movementReasonLabel,
  reversibleNoun,
  saleMargin,
} from '../../utils/stockMovements'
import { downloadCsv } from '../reports/reportUtils'
import StatTile from '../reports/components/StatTile'
import DocumentDialog from './components/DocumentDialog'
import { documentGroups } from './documentGroups'
import SalePricesTab from './prices/SalePricesTab'
import ListEmptyState from '../../components/ListEmptyState'

const KEYS = ['tab', 'from', 'to', 'resources', 'category', 'partner', 'actor'] as const

/** Cel mult atâtea rânduri în exportul CSV. */
const CSV_LIMIT = 5000

type PageTab = 'purchase' | 'sale' | 'market'

/** Valoarea din URL a tabului (`tab=`): achizițiile sunt implicite. */
const TAB_PARAM: Record<PageTab, string> = {
  purchase: '',
  sale: 'sales',
  market: 'market',
}

function PageHeader({ subtitle, actions }: { subtitle: string; actions?: ReactNode }) {
  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, mb: 2, gap: 1.5 }}
    >
      <Box>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>
          Achiziții și vânzări
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {subtitle}
        </Typography>
      </Box>
      {actions}
    </Stack>
  )
}

function PageTabs({ value, onChange }: { value: PageTab; onChange: (next: PageTab) => void }) {
  return (
    <Tabs
      value={value}
      onChange={(_, next: PageTab) => onChange(next)}
      variant="scrollable"
      allowScrollButtonsMobile
      sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}
    >
      <Tab value="purchase" label="Achiziții" />
      <Tab value="sale" label="Vânzări" />
      <Tab value="market" label="Prețuri de piață" />
    </Tabs>
  )
}

/** Tabul „Prețuri de piață” (T82): fără filtre și fără lista de documente. */
function MarketPricesView() {
  const { update } = useUrlFilters(KEYS)
  return (
    <Box sx={{ p: { xs: 2, md: 4 } }}>
      <PageHeader subtitle="Când merită să vinzi: prețul pieței din România și prețurile tale, lună cu lună." />
      <PageTabs
        value="market"
        onChange={(next) => update({ tab: TAB_PARAM[next], partner: '', actor: '' })}
      />
      <SalePricesTab />
    </Box>
  )
}

/**
 * Achizițiile și vânzările fermei: doar mișcările cu partener extern (furnizor sau client), cu
 * totalurile filtrului, efectul achizițiilor asupra prețului mediu și marja vânzărilor; plus
 * prețurile de vânzare pe luni, ale pieței și ale fermei (T82).
 */
export default function PurchasesSalesPage() {
  const [params] = useSearchParams()
  return params.get('tab') === 'market' ? <MarketPricesView /> : <MovementsView />
}

function MovementsView() {
  const { values, update } = useUrlFilters(KEYS)
  const tab: 'purchase' | 'sale' = values.tab === 'sales' ? 'sale' : 'purchase'
  const isPurchase = tab === 'purchase'
  const canWrite = useHasPermission('resources:write')
  const show = useNotificationStore((state) => state.show)
  const [documentReason, setDocumentReason] = useState<'purchase' | 'sale' | null>(null)
  const [toReverse, setToReverse] = useState<StockMovement | null>(null)
  const [exporting, setExporting] = useState(false)

  const { data: resources } = useResources()
  const { data: options } = useStockFilterOptions(tab)
  const reverse = useReverseStockMovement()

  const filter: StockMovementFilter = {
    reason: tab,
    resource_ids: values.resources || undefined,
    category: values.category || undefined,
    counterparty: values.partner || undefined,
    actor_id: values.actor ? Number(values.actor) : undefined,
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
  const movements = page?.items ?? []
  const groups = documentGroups(movements)

  const selectedIds = values.resources ? values.resources.split(',').map(Number) : []
  const selectedResources = (resources ?? []).filter((r) => selectedIds.includes(r.id))
  // o singură schimbare a adresei: a doua, imediat după prima, ar pune filtrele la loc
  const resetFilters = () =>
    update({ ...Object.fromEntries(KEYS.map((key) => [key, ''])), tab: values.tab })
  const filtersActive = KEYS.some((key) => key !== 'tab' && values[key])

  // vânzări: costul net (ieșiri minus anulări) și marja
  const saleCost = summary ? Math.round((summary.out_value - summary.in_value) * 100) / 100 : 0
  const saleMarginTotal = summary ? Math.round((summary.document_total - saleCost) * 100) / 100 : 0
  const saleMarginPercent = summary ? marginPercent(saleMarginTotal, summary.document_total) : null

  const exportCsv = async () => {
    setExporting(true)
    try {
      const rows: StockMovement[] = []
      for (let pageNumber = 1; rows.length < CSV_LIMIT; pageNumber++) {
        const result = await stockMovementsApi.listPage({
          ...filter,
          page: pageNumber,
          page_size: 200,
        })
        rows.push(...result.items)
        if (rows.length >= result.total || result.items.length === 0) break
      }
      const headers = isPurchase
        ? [
            'Data',
            'Document',
            'Furnizor',
            'Resursă',
            'Cantitate',
            'Unitate',
            'Preț unitar',
            'Total',
            'Preț mediu înainte',
            'Preț mediu după',
            'Înregistrat de',
            'Tip',
          ]
        : [
            'Data',
            'Document',
            'Client',
            'Resursă',
            'Cantitate',
            'Unitate',
            'Preț vânzare',
            'Total',
            'Cost',
            'Marjă',
            'Marjă %',
            'Înregistrat de',
            'Tip',
          ]
      const csvRows = rows.map((row) => {
        const quantity = Math.abs(row.quantity_delta)
        const common = [
          row.operation_date,
          row.document_number,
          row.counterparty,
          row.resource_name,
          quantity,
          row.unit,
          row.document_unit_price ?? '',
          row.document_total ?? '',
        ]
        const kind = movementReasonLabel(row)
        if (isPurchase) {
          return [
            ...common,
            row.previous_average_price ?? '',
            row.resulting_average_price ?? '',
            row.actor_name ?? '',
            kind,
          ]
        }
        const margin = saleMargin(row)
        const cost =
          row.total_cost == null ? '' : row.reversal_of_id ? -row.total_cost : row.total_cost
        return [
          ...common,
          cost,
          margin ?? '',
          marginPercent(margin, row.document_total) ?? '',
          row.actor_name ?? '',
          kind,
        ]
      })
      downloadCsv(
        `${isPurchase ? 'achizitii' : 'vanzari'}-${new Date().toISOString().slice(0, 10)}.csv`,
        headers,
        csvRows
      )
    } catch (error) {
      show(getApiErrorMessage(error, 'Nu am putut exporta lista.'), 'error')
    } finally {
      setExporting(false)
    }
  }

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

  const columnCount = (isPurchase ? 9 : 10) + (canWrite ? 1 : 0)

  return (
    <Box sx={{ p: { xs: 2, md: 4 } }}>
      <PageHeader
        subtitle="Facturile de la furnizori și vânzările către clienți, cu prețul mediu și marja."
        actions={
          <Stack direction="row" spacing={1} sx={{ flexShrink: 0 }}>
            <Button
              variant="outlined"
              startIcon={exporting ? <CircularProgress size={16} /> : <FileDownloadOutlined />}
              onClick={exportCsv}
              disabled={exporting || !page?.total}
            >
              Export CSV
            </Button>
            {canWrite && (
              <Button
                variant="contained"
                startIcon={<AddOutlined />}
                onClick={() => setDocumentReason(tab)}
              >
                {isPurchase ? 'Achiziție nouă' : 'Vânzare nouă'}
              </Button>
            )}
          </Stack>
        }
      />

      <PageTabs
        value={tab}
        onChange={(next) => update({ tab: TAB_PARAM[next], partner: '', actor: '' })}
      />

      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        {isPurchase ? (
          <>
            <Grid size={{ xs: 12, sm: 4 }}>
              <StatTile
                label="Total cumpărat"
                value={summary ? formatLei(summary.document_total) : '…'}
              />
            </Grid>
            <Grid size={{ xs: 6, sm: 4 }}>
              <StatTile label="Documente" value={summary ? String(summary.document_count) : '…'} />
            </Grid>
            <Grid size={{ xs: 6, sm: 4 }}>
              <StatTile
                label="Furnizor principal"
                value={summary?.top_counterparty || '–'}
                hint={
                  summary?.top_counterparty ? formatLei(summary.top_counterparty_total) : undefined
                }
              />
            </Grid>
          </>
        ) : (
          <>
            <Grid size={{ xs: 12, sm: 4 }}>
              <StatTile
                label="Total vândut"
                value={summary ? formatLei(summary.document_total) : '…'}
              />
            </Grid>
            <Grid size={{ xs: 6, sm: 4 }}>
              <StatTile label="Cost la prețul mediu" value={summary ? formatLei(saleCost) : '…'} />
            </Grid>
            <Grid size={{ xs: 6, sm: 4 }}>
              <StatTile
                label="Marjă"
                value={summary ? formatLei(saleMarginTotal) : '…'}
                hint={
                  saleMarginPercent != null
                    ? `${formatPercent(saleMarginPercent)} din vânzări`
                    : undefined
                }
              />
            </Grid>
          </>
        )}
      </Grid>

      <Card component="section" aria-label="Filtre" sx={{ p: 2, mb: 2 }}>
        <Stack spacing={1.5}>
          <PeriodFilter
            value={{ from: values.from, to: values.to }}
            onChange={(period) => update(period)}
            presets={['all', 'month', 'last_month', 'season']}
          />
          <Box
            sx={{
              display: 'grid',
              gap: 1.5,
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(auto-fill, minmax(190px, 1fr))' },
            }}
          >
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
            <TextField
              select
              size="small"
              label={isPurchase ? 'Furnizor' : 'Client'}
              value={values.partner}
              onChange={(event) => update({ partner: event.target.value })}
            >
              <MenuItem value="">{isPurchase ? 'Toți furnizorii' : 'Toți clienții'}</MenuItem>
              {(options?.counterparties ?? []).map((name) => (
                <MenuItem key={name} value={name}>
                  {name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              size="small"
              label="Înregistrat de"
              value={values.actor}
              onChange={(event) => update({ actor: event.target.value })}
            >
              <MenuItem value="">Oricine</MenuItem>
              {(options?.actors ?? []).map((actor) => (
                <MenuItem key={actor.id} value={String(actor.id)}>
                  {actor.name}
                </MenuItem>
              ))}
            </TextField>
            {filtersActive && (
              <Button
                size="small"
                startIcon={<RestartAltOutlined />}
                onClick={resetFilters}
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
            Nu am putut încărca lista.
          </Alert>
        ) : (
          <>
            <Box sx={{ overflowX: 'auto' }}>
              <ResponsiveTable
                size="small"
                cardsBelow="md"
                sx={{ '& .MuiTableCell-root': { px: { md: 1 } } }}
              >
                <TableHead>
                  <TableRow>
                    <TableCell>Data</TableCell>
                    <TableCell>Document</TableCell>
                    <TableCell>{isPurchase ? 'Furnizor' : 'Client'}</TableCell>
                    <TableCell>Resursă</TableCell>
                    <TableCell align="right">Cantitate</TableCell>
                    <TableCell align="right">
                      {isPurchase ? 'Preț unitar' : 'Preț vânzare'}
                    </TableCell>
                    <TableCell align="right">Total (lei)</TableCell>
                    {isPurchase ? (
                      <TableCell align="right">Preț mediu</TableCell>
                    ) : (
                      <>
                        <TableCell align="right">Cost (lei)</TableCell>
                        <TableCell align="right">Marjă</TableCell>
                      </>
                    )}
                    <TableCell>Înregistrat de</TableCell>
                    {canWrite && <TableCell align="right">Acțiuni</TableCell>}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {groups.map((group) => (
                    <Fragment key={group.key}>
                      {group.items.length > 1 && (
                        <TableRow sx={{ bgcolor: '#f3f7f4' }}>
                          <TableCell colSpan={columnCount} sx={{ py: 0.75 }}>
                            <Typography sx={{ fontSize: '0.8rem', fontWeight: 700 }}>
                              {group.items[0].document_number} ·{' '}
                              {group.items[0].counterparty || '–'} ·{' '}
                              {formatIsoDay(group.items[0].operation_date)} · {group.items.length}{' '}
                              produse · {formatLei(group.total)}
                            </Typography>
                          </TableCell>
                        </TableRow>
                      )}
                      {group.items.map((movement) => {
                        const margin = saleMargin(movement)
                        const percent = marginPercent(margin, movement.document_total)
                        const effect = averageEffect(movement)
                        const reversal = movement.reversal_of_id != null
                        return (
                          <TableRow
                            key={movement.id}
                            hover
                            sx={
                              reversal || movement.reversed_by_id
                                ? { '& td': { color: 'text.secondary' } }
                                : undefined
                            }
                          >
                            <TableCell sx={{ whiteSpace: 'nowrap' }}>
                              {formatIsoDay(movement.operation_date)}
                              {(reversal || movement.reversed_by_id) && (
                                <Chip
                                  size="small"
                                  variant="outlined"
                                  label={reversal ? movementReasonLabel(movement) : 'anulată'}
                                  sx={{ display: 'flex', width: 'fit-content', mt: 0.5 }}
                                />
                              )}
                            </TableCell>
                            <TableCell sx={{ whiteSpace: 'nowrap' }}>
                              {movement.document_number || '–'}
                            </TableCell>
                            <TableCell>{movement.counterparty || '–'}</TableCell>
                            <TableCell>
                              <Link
                                component={RouterLink}
                                to={`/resources/${movement.resource_id}`}
                              >
                                {movement.resource_name}
                              </Link>
                            </TableCell>
                            <TableCell
                              align="right"
                              sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}
                            >
                              {reversal ? '−' : ''}
                              {formatStockQuantity(Math.abs(movement.quantity_delta))}{' '}
                              {resourceUnitLabel(movement.unit)}
                            </TableCell>
                            <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                              {movement.document_unit_price == null
                                ? '–'
                                : formatMoney(movement.document_unit_price)}
                            </TableCell>
                            <TableCell
                              align="right"
                              sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}
                            >
                              {movement.document_total == null
                                ? '–'
                                : formatMoney(movement.document_total)}
                            </TableCell>
                            {isPurchase ? (
                              <TableCell
                                align="right"
                                sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}
                              >
                                {effect ?? '–'}
                              </TableCell>
                            ) : (
                              <>
                                <TableCell
                                  align="right"
                                  sx={{ fontVariantNumeric: 'tabular-nums' }}
                                >
                                  {movement.total_cost == null
                                    ? '–'
                                    : formatMoney(
                                        reversal ? -movement.total_cost : movement.total_cost
                                      )}
                                </TableCell>
                                <TableCell
                                  align="right"
                                  sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}
                                >
                                  {margin == null || reversal ? (
                                    '–'
                                  ) : (
                                    <Box>
                                      {formatMoney(margin)}
                                      {percent != null && (
                                        <Typography
                                          component="span"
                                          sx={{
                                            display: 'block',
                                            fontSize: '0.72rem',
                                            color: 'text.secondary',
                                          }}
                                        >
                                          {formatPercent(percent)}
                                        </Typography>
                                      )}
                                    </Box>
                                  )}
                                </TableCell>
                              </>
                            )}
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
                    </Fragment>
                  ))}
                  {movements.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={columnCount}>
                        <Box sx={{ py: 3, textAlign: 'center', color: 'text.secondary' }}>
                          <ListEmptyState
                            emptyText={isPurchase ? 'Nicio achiziție încă.' : 'Nicio vânzare încă.'}
                            onReset={filtersActive || isPlaceholderData ? resetFilters : undefined}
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
      </Card>

      <DocumentDialog reason={documentReason} onClose={() => setDocumentReason(null)} />

      <ModalConfirmAction
        open={toReverse != null}
        title={`Anulezi ${toReverse ? reversibleNoun(toReverse.reason) : ''}?`}
        description={
          toReverse
            ? `Se înregistrează mișcarea inversă: ${formatStockQuantity(Math.abs(toReverse.quantity_delta))} ${resourceUnitLabel(toReverse.unit)} de ${toReverse.resource_name}${toReverse.document_number ? `, documentul ${toReverse.document_number}` : ''}. Originalul rămâne în listă, iar prețul mediu se recalculează.`
            : ''
        }
        confirmText="Anulează mișcarea"
        cancelText="Renunță"
        loading={reverse.isPending}
        onClose={() => setToReverse(null)}
        onConfirm={confirmReverse}
      />
    </Box>
  )
}
