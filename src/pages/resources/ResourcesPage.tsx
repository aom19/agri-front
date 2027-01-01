import { useState, type MouseEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AddOutlined,
  AddShoppingCartOutlined,
  DeleteOutlined,
  EditOutlined,
  FactCheckOutlined,
  MoreVertOutlined,
  SearchOutlined,
} from '@mui/icons-material'
import {
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  FormControlLabel,
  Grid,
  IconButton,
  InputAdornment,
  ListItemIcon,
  Menu,
  MenuItem,
  Stack,
  Switch,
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
import { resourceApi, type Resource } from '../../api/resource.api'
import type { ManualStockMovementReason } from '../../api/stockMovement.api'
import { ModalConfirmAction } from '../../components'
import ResourceCategoryChips from '../../components/ResourceCategoryChips'
import ResponsiveTable from '../../components/ResponsiveTable'
import TablePaginationBar from '../../components/TablePaginationBar'
import StockJournal from '../../components/stock/StockJournal'
import { LastPurchasePrice, StockLevel, StockStatusChip } from '../../components/stock/StockFigures'
import StockMovementFormDialog from '../../components/stock/StockMovementFormDialog'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { usePagedQuery } from '../../hooks/usePagedQuery'
import { usePagination } from '../../hooks/usePagination'
import { useHasPermission } from '../../hooks/usePermissions'
import {
  RESOURCES_KEY,
  useDeleteResource,
  useResourceCategoryCounts,
  useStockSummary,
} from '../../hooks/useResources'
import { useUrlFilters } from '../../hooks/useUrlFilters'
import { resourceUnitLabel } from '../../schemas/resource.schema'
import { useNotificationStore } from '../../store/notification.store'
import { getApiErrorMessage } from '../../utils/getApiErrorMessage'
import { resourceCategoryLabel } from '../../utils/resourceCategories'
import { formatLei, formatMoney, formatStockQuantity } from '../../utils/stockMovements'
import StatTile from '../reports/components/StatTile'
import PlannedNeedsTab from './components/PlannedNeedsTab'
import ResourceFormDialog from './components/ResourceFormDialog'
import ListEmptyState from '../../components/ListEmptyState'

const PAGE_FILTER_KEYS = ['tab', 'q', 'cat', 'below'] as const

/** Prețul mediu ponderat (lei pe unitatea resursei); fără achiziții încă, o liniuță. */
function formatAveragePrice(resource: Resource): string {
  if (resource.price_per_unit <= 0) return '–'
  return formatMoney(resource.price_per_unit)
}

type MovementTarget = { resource: Resource; reason: ManualStockMovementReason }

/**
 * Stocurile fermei: cifrele de sus, stocul de acum al fiecărei resurse și jurnalul de magazie.
 * Rândul duce la pagina resursei; din listă se fac doar achiziția rapidă și inventarul.
 */
export default function ResourcesPage() {
  const navigate = useNavigate()
  const { values, update } = useUrlFilters(PAGE_FILTER_KEYS)
  const tab = values.tab === 'movements' || values.tab === 'planned' ? values.tab : 'stock'
  const belowOnly = values.below === '1'
  const show = useNotificationStore((state) => state.show)
  const canWrite = useHasPermission('resources:write')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Resource | null>(null)
  const [toDelete, setToDelete] = useState<Resource | null>(null)
  const [movement, setMovement] = useState<MovementTarget | null>(null)
  const [menu, setMenu] = useState<{ anchor: HTMLElement; resource: Resource } | null>(null)

  const { data: summary } = useStockSummary()
  const { data: categoryCounts } = useResourceCategoryCounts()
  const deleteResource = useDeleteResource()

  // textul se trimite cu întârziere, ca să nu facă o cerere la fiecare tastă
  const debouncedSearch = useDebouncedValue(values.q.trim(), 300)
  const pagination = usePagination({ cat: values.cat, debouncedSearch, belowOnly })
  const {
    data: resourcesPage,
    isPending,
    isPlaceholderData,
  } = usePagedQuery(
    RESOURCES_KEY,
    resourceApi.getResourcesPage,
    {
      category: values.cat,
      q: debouncedSearch,
      below_minimum: belowOnly || undefined,
      ...pagination.params,
    },
    tab === 'stock'
  )
  const resources = resourcesPage?.items ?? []
  const searching = Boolean(debouncedSearch || values.cat)
  const resetSearch = () => update({ q: '', cat: '', below: '' })

  const openMenu = (event: MouseEvent<HTMLElement>, resource: Resource) => {
    event.stopPropagation()
    setMenu({ anchor: event.currentTarget, resource })
  }
  const fromMenu = (action: (resource: Resource) => void) => () => {
    if (menu) action(menu.resource)
    setMenu(null)
  }

  const handleDelete = async () => {
    if (!toDelete) return
    try {
      await deleteResource.mutateAsync(String(toDelete.id))
      show('Resursa a fost ștearsă.', 'success')
      setToDelete(null)
    } catch (error) {
      show(getApiErrorMessage(error, 'Nu am putut șterge resursa.'), 'error')
    }
  }

  const showBelowMinimum = () => update({ tab: '', below: '1', q: '', cat: '' })

  return (
    <Box sx={{ p: { xs: 2, md: 4 } }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, mb: 2, gap: 1.5 }}
      >
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700 }}>
            Stocuri
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Ce e în magazie acum, cât valorează și tot ce a intrat sau a ieșit.
          </Typography>
        </Box>
        {canWrite && (
          <Button
            variant="contained"
            startIcon={<AddOutlined />}
            onClick={() => {
              setEditing(null)
              setFormOpen(true)
            }}
          >
            Resursă nouă
          </Button>
        )}
      </Stack>

      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        <Grid size={{ xs: 6, lg: 3 }}>
          <StatTile
            label="Valoarea stocului"
            value={summary ? formatLei(summary.total_value) : '…'}
            hint="la prețul mediu"
          />
        </Grid>
        <Grid size={{ xs: 6, lg: 3 }}>
          <Box
            role="button"
            tabIndex={0}
            aria-label="Arată resursele sub minim"
            onClick={showBelowMinimum}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') showBelowMinimum()
            }}
            sx={{
              height: '100%',
              cursor: 'pointer',
              borderRadius: 1,
              '&:hover': { opacity: 0.85 },
            }}
          >
            <StatTile
              label="Sub minim"
              value={summary ? String(summary.below_minimum_count) : '…'}
              hint="apasă pentru listă"
              accent="#b45309"
            />
          </Box>
        </Grid>
        <Grid size={{ xs: 6, lg: 3 }}>
          <StatTile
            label="La lucrări în curs"
            value={summary ? formatLei(summary.in_progress_value) : '…'}
            hint="materiale date, nereturnate"
          />
        </Grid>
        <Grid size={{ xs: 6, lg: 3 }}>
          <StatTile
            label="Achiziții luna aceasta"
            value={summary ? formatLei(summary.month_purchases) : '…'}
            hint="total din facturi"
          />
        </Grid>
      </Grid>

      <Tabs
        value={tab}
        onChange={(_, next: string) => update({ tab: next === 'stock' ? '' : next })}
        sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}
      >
        <Tab value="stock" label="Stoc acum" />
        <Tab value="movements" label="Mișcări" />
        <Tab value="planned" label="Necesar" />
      </Tabs>

      {tab === 'movements' ? (
        <StockJournal />
      ) : tab === 'planned' ? (
        <PlannedNeedsTab />
      ) : (
        <>
          <Box sx={{ mb: 2 }}>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1.5}
              sx={{ alignItems: { sm: 'center' } }}
            >
              <TextField
                value={values.q}
                onChange={(event) => update({ q: event.target.value })}
                label="Caută resursă"
                placeholder="după nume, categorie sau unitate"
                size="small"
                fullWidth
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchOutlined sx={{ fontSize: 18, color: 'text.secondary' }} />
                      </InputAdornment>
                    ),
                  },
                }}
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={belowOnly}
                    onChange={(event) => update({ below: event.target.checked ? '1' : '' })}
                  />
                }
                label="Doar sub minim"
                sx={{ flexShrink: 0, whiteSpace: 'nowrap' }}
              />
            </Stack>
            <Box sx={{ mt: 1.5 }}>
              <ResourceCategoryChips
                value={values.cat}
                onChange={(cat) => update({ cat })}
                counts={categoryCounts}
              />
            </Box>
          </Box>

          {isPending ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
              <CircularProgress size={28} />
            </Box>
          ) : (
            <Card>
              <CardContent sx={{ p: { xs: 0, sm: 2 }, '&:last-child': { pb: { xs: 0, sm: 2 } } }}>
                <Box sx={{ overflowX: 'auto' }}>
                  <ResponsiveTable
                    size="small"
                    cardsBelow="md"
                    sx={{ '& .MuiTableCell-root': { px: { md: 1 } } }}
                  >
                    <TableHead>
                      <TableRow>
                        <TableCell>Nume</TableCell>
                        <TableCell>Categorie</TableCell>
                        <TableCell>Stoc</TableCell>
                        <TableCell align="right">Minim</TableCell>
                        <TableCell>Status</TableCell>
                        <TableCell align="right">Preț mediu (lei)</TableCell>
                        <TableCell align="right">Ultimul preț achiziție</TableCell>
                        <TableCell align="right">Valoare stoc</TableCell>
                        <TableCell align="right">La lucrări în curs</TableCell>
                        {canWrite && <TableCell align="right">Acțiuni</TableCell>}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {resources.map((resource) => {
                        const unit = resourceUnitLabel(resource.unit)
                        return (
                          <TableRow
                            key={resource.id}
                            hover
                            onClick={() => navigate(`/resources/${resource.id}`)}
                            sx={{ cursor: 'pointer' }}
                          >
                            <TableCell sx={{ fontWeight: 600 }}>{resource.name}</TableCell>
                            <TableCell>{resourceCategoryLabel(resource.category)}</TableCell>
                            <TableCell>
                              <StockLevel resource={resource} />
                            </TableCell>
                            <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                              {resource.minimum_quantity > 0
                                ? `${formatStockQuantity(resource.minimum_quantity)} ${unit}`
                                : '–'}
                            </TableCell>
                            <TableCell>
                              <StockStatusChip resource={resource} />
                            </TableCell>
                            <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                              {formatAveragePrice(resource)}
                            </TableCell>
                            <TableCell align="right">
                              <LastPurchasePrice resource={resource} />
                            </TableCell>
                            <TableCell
                              align="right"
                              sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}
                            >
                              {formatLei(resource.stock_value)}
                            </TableCell>
                            <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                              {resource.in_progress_quantity > 0
                                ? `${formatStockQuantity(resource.in_progress_quantity)} ${unit}`
                                : '–'}
                            </TableCell>
                            {canWrite && (
                              <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                                <Tooltip title="Achiziție rapidă">
                                  <IconButton
                                    size="small"
                                    aria-label="Achiziție rapidă"
                                    onClick={(event) => {
                                      event.stopPropagation()
                                      setMovement({ resource, reason: 'purchase' })
                                    }}
                                  >
                                    <AddShoppingCartOutlined fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                                <IconButton
                                  size="small"
                                  aria-label={`Mai multe pentru ${resource.name}`}
                                  onClick={(event) => openMenu(event, resource)}
                                >
                                  <MoreVertOutlined fontSize="small" />
                                </IconButton>
                              </TableCell>
                            )}
                          </TableRow>
                        )
                      })}
                      {resources.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={10}>
                            <Box sx={{ py: 3, textAlign: 'center', color: 'text.secondary' }}>
                              <ListEmptyState
                                emptyText="Nu există resurse încă."
                                noMatchText={
                                  belowOnly && !searching
                                    ? 'Nicio resursă nu e sub minim.'
                                    : undefined
                                }
                                onReset={
                                  searching || belowOnly || isPlaceholderData
                                    ? resetSearch
                                    : undefined
                                }
                              />
                            </Box>
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </ResponsiveTable>
                </Box>
                <TablePaginationBar pagination={pagination} total={resourcesPage?.total} />
              </CardContent>
            </Card>
          )}
        </>
      )}

      <Menu anchorEl={menu?.anchor} open={menu != null} onClose={() => setMenu(null)}>
        <MenuItem onClick={fromMenu((resource) => setMovement({ resource, reason: 'inventory' }))}>
          <ListItemIcon>
            <FactCheckOutlined fontSize="small" />
          </ListItemIcon>
          Inventar
        </MenuItem>
        <MenuItem
          onClick={fromMenu((resource) => {
            setEditing(resource)
            setFormOpen(true)
          })}
        >
          <ListItemIcon>
            <EditOutlined fontSize="small" />
          </ListItemIcon>
          Editează
        </MenuItem>
        <MenuItem onClick={fromMenu(setToDelete)} sx={{ color: 'error.main' }}>
          <ListItemIcon>
            <DeleteOutlined fontSize="small" color="error" />
          </ListItemIcon>
          Șterge
        </MenuItem>
      </Menu>

      <ResourceFormDialog
        open={formOpen}
        resource={editing}
        onClose={() => setFormOpen(false)}
        onCreated={(created) => setMovement({ resource: created, reason: 'purchase' })}
      />

      <StockMovementFormDialog
        resource={movement?.resource ?? null}
        reason={movement?.reason}
        onClose={() => setMovement(null)}
      />

      <ModalConfirmAction
        open={toDelete != null}
        title="Șterge resursă"
        description={toDelete ? `Confirmi ștergerea resursei „${toDelete.name}”?` : ''}
        confirmText="Șterge"
        loading={deleteResource.isPending}
        onClose={() => setToDelete(null)}
        onConfirm={handleDelete}
      />
    </Box>
  )
}
