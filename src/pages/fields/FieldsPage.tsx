import { useMemo, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { MapOutlined } from '@mui/icons-material'
import { Box, CircularProgress, InputAdornment, TextField } from '@mui/material'
import { getApiErrorMessage } from '../../utils/getApiErrorMessage'
import { ModalConfirmAction } from '../../components'
import { useNotificationStore } from '../../store/notification.store'
import { FIELDS_KEY, useDeleteField, useFields } from '../../hooks/useFields'
import { fieldsApi, type Field } from '../../api/fields.api'
import FieldImportDialog from './import/FieldImportDialog'
import { useHasPermission } from '../../hooks/usePermissions'
import { FieldFiltersModal, FieldMapModal, FieldsPageHeader, FieldsTable } from './components'
import { usePagedQuery } from '../../hooks/usePagedQuery'
import { usePagination } from '../../hooks/usePagination'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import TablePaginationBar from '../../components/TablePaginationBar'

/** Filtrul de suprafață din formular: gol sau invalid = fără filtru. */
function parseAreaFilter(value: string): number | undefined {
  if (value.trim() === '') return undefined
  const parsed = Number(value.replace(',', '.'))
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined
}

export default function FieldsPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const editParam = searchParams.get('edit')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [mapViewOpen, setMapViewOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const canWrite = useHasPermission('fields:write')
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [fieldToDelete, setFieldToDelete] = useState<Field | null>(null)
  const [nameFilter, setNameFilter] = useState('')
  const [minAreaFilter, setMinAreaFilter] = useState('')
  const [maxAreaFilter, setMaxAreaFilter] = useState('')
  const [filterNameDraft, setFilterNameDraft] = useState('')
  const [filterMinDraft, setFilterMinDraft] = useState('')
  const [filterMaxDraft, setFilterMaxDraft] = useState('')
  const [sortBy, setSortBy] = useState<'name' | 'area'>('name')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc')

  const { show } = useNotificationStore()
  // lista completă, pentru hartă
  const { data: fields } = useFields()
  const deleteField = useDeleteField()

  // Tabelul: căutarea, filtrele de suprafață, ordinea și paginarea se fac în API, iar suprafața
  // totală e a tuturor terenurilor filtrate, nu doar a paginii. Harta folosește lista completă.
  const debouncedName = useDebouncedValue(nameFilter.trim(), 300)
  const fieldFilter = {
    q: debouncedName || undefined,
    min_area: parseAreaFilter(minAreaFilter),
    max_area: parseAreaFilter(maxAreaFilter),
    sort: sortBy,
    order: sortOrder,
  }
  const pagination = usePagination(fieldFilter)
  const {
    data: fieldsPage,
    isLoading: fieldsPageLoading,
    isPlaceholderData,
  } = usePagedQuery(FIELDS_KEY, fieldsApi.getPage, { ...fieldFilter, ...pagination.params })
  const filteredSortedFields = fieldsPage?.items ?? []
  // și cât se încarcă lista nouă, ca mesajul de listă goală să nu se schimbe între timp
  const searching =
    Boolean(fieldFilter.q) ||
    fieldFilter.min_area !== undefined ||
    fieldFilter.max_area !== undefined ||
    isPlaceholderData
  const totalFilteredArea = fieldsPage?.total_area_ha ?? 0

  const mapFields = useMemo(
    () =>
      (fields ?? []).map((field) => ({ id: field.id, name: field.name, geometry: field.geometry })),
    [fields]
  )

  const activeFilterCount =
    Number(Boolean(nameFilter.trim())) +
    Number(Boolean(minAreaFilter.trim())) +
    Number(Boolean(maxAreaFilter.trim()))

  const handleSortClick = (column: 'name' | 'area') => {
    if (sortBy !== column) {
      setSortBy(column)
      setSortOrder('asc')
      return
    }
    setSortOrder((currentOrder) => (currentOrder === 'asc' ? 'desc' : 'asc'))
  }

  const openFiltersDialog = () => {
    setFilterNameDraft(nameFilter)
    setFilterMinDraft(minAreaFilter)
    setFilterMaxDraft(maxAreaFilter)
    setFiltersOpen(true)
  }

  const closeFiltersDialog = () => {
    setFiltersOpen(false)
  }

  const applyFilters = () => {
    setNameFilter(filterNameDraft)
    setMinAreaFilter(filterMinDraft)
    setMaxAreaFilter(filterMaxDraft)
    setFiltersOpen(false)
  }

  const clearFilters = () => {
    setFilterNameDraft('')
    setFilterMinDraft('')
    setFilterMaxDraft('')
    setNameFilter('')
    setMinAreaFilter('')
    setMaxAreaFilter('')
  }

  const openMapView = () => setMapViewOpen(true)
  const closeMapView = () => setMapViewOpen(false)

  // adăugarea și editarea au pagina lor, cu harta mare (T83)
  const openCreatePage = () => navigate('/fields/new?return=/fields')
  const openEditPage = (field: Field) => navigate(`/fields/${field.id}/edit?return=/fields`)
  const openFieldPage = (field: Field) => navigate(`/fields/${field.id}`)

  const handleDelete = (id: string) => {
    const field = fields?.find((item) => item.id === id) ?? null
    setFieldToDelete(field)
    setDeleteDialogOpen(true)
  }

  const closeDeleteDialog = () => {
    if (deleteField.isPending) return
    setDeleteDialogOpen(false)
    setFieldToDelete(null)
  }

  const confirmDelete = () => {
    if (!fieldToDelete) return

    deleteField.mutate(fieldToDelete.id, {
      onSuccess: () => show('Terenul a fost șters.', 'success'),
      onError: (error) => show(getApiErrorMessage(error, 'Nu am putut șterge terenul.'), 'error'),
      onSettled: () => closeDeleteDialog(),
    })
  }

  // adresa veche `/fields?edit=<id>` duce la pagina de editare
  if (editParam) return <Navigate to={`/fields/${editParam}/edit`} replace />

  return (
    <Box sx={{ p: { xs: 2, md: 4 } }}>
      <FieldsPageHeader
        totalResults={fieldsPage?.total ?? 0}
        totalFilteredArea={totalFilteredArea}
        activeFilterCount={activeFilterCount}
        onOpenMap={openMapView}
        onCreate={canWrite ? openCreatePage : undefined}
        onImport={canWrite ? () => setImportOpen(true) : undefined}
      />

      {importOpen && (
        <FieldImportDialog existing={fields ?? []} onClose={() => setImportOpen(false)} />
      )}

      <Box sx={{ mb: 2 }}>
        <TextField
          value={nameFilter}
          onChange={(event) => setNameFilter(event.target.value)}
          label="Caută teren"
          placeholder="după nume"
          fullWidth
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <MapOutlined sx={{ fontSize: 18, color: 'text.secondary' }} />
                </InputAdornment>
              ),
            },
          }}
        />
      </Box>

      {fieldsPageLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
          <CircularProgress size={28} />
        </Box>
      ) : (
        <FieldsTable
          onResetSearch={searching ? clearFilters : undefined}
          fields={filteredSortedFields}
          isLoading={fieldsPageLoading}
          footer={<TablePaginationBar pagination={pagination} total={fieldsPage?.total} />}
          totalFilteredArea={totalFilteredArea}
          sortBy={sortBy}
          sortOrder={sortOrder}
          onOpenFilters={openFiltersDialog}
          onSortClick={handleSortClick}
          onView={openFieldPage}
          onEdit={canWrite ? openEditPage : undefined}
          onDelete={canWrite ? handleDelete : undefined}
        />
      )}

      <FieldFiltersModal
        open={filtersOpen}
        filterNameDraft={filterNameDraft}
        filterMinDraft={filterMinDraft}
        filterMaxDraft={filterMaxDraft}
        onChangeName={setFilterNameDraft}
        onChangeMin={setFilterMinDraft}
        onChangeMax={setFilterMaxDraft}
        onClose={closeFiltersDialog}
        onReset={clearFilters}
        onApply={applyFilters}
      />

      <ModalConfirmAction
        open={deleteDialogOpen}
        title="Ștergere teren"
        description={
          fieldToDelete
            ? `Ești sigur că vrei să ștergi terenul "${fieldToDelete.name}"? Acțiunea nu poate fi anulată.`
            : 'Ești sigur că vrei să ștergi acest teren? Acțiunea nu poate fi anulată.'
        }
        confirmText={deleteField.isPending ? 'Se șterge...' : 'Șterge'}
        cancelText="Renunță"
        loading={deleteField.isPending}
        onClose={closeDeleteDialog}
        onConfirm={confirmDelete}
      />

      <FieldMapModal open={mapViewOpen} fields={mapFields} onClose={closeMapView} />
    </Box>
  )
}
