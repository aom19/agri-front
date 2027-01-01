import { useState } from 'react'
import { SearchOutlined } from '@mui/icons-material'
import { Box, CircularProgress, InputAdornment, TextField } from '@mui/material'
import { ModalConfirmAction } from '../../components'
import { useHasPermission } from '../../hooks/usePermissions'
import {
  useCreateOperator,
  useDeleteOperator,
  useDisableOperator,
  useEnableOperator,
  useSetOperatorPassword,
  useUpdateOperator,
  OPERATOR_KEY,
} from '../../hooks/useOperators'
import type { Operator } from '../../api/operator.api'
import { useNotificationStore } from '../../store/notification.store'
import { getApiErrorMessage } from '../../utils/getApiErrorMessage'
import {
  operatorFormSchema,
  workHoursFromForm,
  type OperatorFormErrors,
  type OperatorFormValues,
} from '../../schemas/operator.schema'
import { hourlyRateFromForm } from '../../schemas/hourlyRate'
import {
  OperatorFormModal,
  OperatorPasswordDialog,
  OperatorsPageHeader,
  OperatorsTable,
} from './components'
import { usePagedQuery } from '../../hooks/usePagedQuery'
import { usePagination } from '../../hooks/usePagination'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import TablePaginationBar from '../../components/TablePaginationBar'
import { operatorApi } from '../../api/operator.api'

type FormMode = 'create' | 'edit' | 'view'

const initialFormState: OperatorFormValues = {
  first_name: '',
  last_name: '',
  phone: '',
  email: '',
  notes: '',
  work_hours_per_day: '',
  hourly_rate: '',
  password: '',
}

function mapOperatorToFormState(operator: Operator): OperatorFormValues {
  return {
    first_name: operator.first_name ?? '',
    last_name: operator.last_name ?? '',
    phone: operator.phone ?? '',
    email: operator.email ?? '',
    notes: operator.notes ?? '',
    work_hours_per_day:
      operator.work_hours_per_day != null ? String(operator.work_hours_per_day) : '',
    hourly_rate: operator.hourly_rate != null ? String(operator.hourly_rate) : '',
    password: '',
  }
}

/** Cum intră operatorul (T68): telefonul, altfel e-mailul. */
const loginOf = (operator: { phone: string; email: string }) => operator.phone || operator.email

export default function OperatorsPage() {
  const [search, setSearch] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [formMode, setFormMode] = useState<FormMode>('create')
  const [selectedOperator, setSelectedOperator] = useState<Operator | null>(null)
  const [formState, setFormState] = useState<OperatorFormValues>(initialFormState)
  const [formErrors, setFormErrors] = useState<OperatorFormErrors>({})
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [operatorToDelete, setOperatorToDelete] = useState<Operator | null>(null)
  const [passwordFor, setPasswordFor] = useState<Operator | null>(null)

  const show = useNotificationStore((state) => state.show)
  const canWrite = useHasPermission('operators:write')

  // căutarea și paginarea se fac în API; la o căutare nouă tabelul revine la prima pagină
  const debouncedSearch = useDebouncedValue(search.trim(), 300)
  const pagination = usePagination(debouncedSearch)
  const {
    data: operatorsPage,
    isPending,
    isPlaceholderData,
  } = usePagedQuery(OPERATOR_KEY, operatorApi.getOperatorsPage, {
    q: debouncedSearch,
    ...pagination.params,
  })
  const createOperator = useCreateOperator()
  const updateOperator = useUpdateOperator()
  const deleteOperator = useDeleteOperator()
  const disableOperator = useDisableOperator()
  const enableOperator = useEnableOperator()
  const setOperatorPassword = useSetOperatorPassword()

  const submitting = createOperator.isPending || updateOperator.isPending
  const deleting = deleteOperator.isPending

  const filteredOperators = operatorsPage?.items ?? []
  // și cât se încarcă lista nouă, ca mesajul de listă goală să nu se schimbe între timp
  const searching = Boolean(debouncedSearch) || isPlaceholderData

  const openCreateDialog = () => {
    setSelectedOperator(null)
    setFormMode('create')
    setFormState(initialFormState)
    setFormErrors({})
    setFormOpen(true)
  }

  const openEditDialog = (operator: Operator) => {
    setSelectedOperator(operator)
    setFormMode('edit')
    setFormState(mapOperatorToFormState(operator))
    setFormErrors({})
    setFormOpen(true)
  }

  const openViewDialog = (operator: Operator) => {
    setSelectedOperator(operator)
    setFormMode('view')
    setFormState(mapOperatorToFormState(operator))
    setFormErrors({})
    setFormOpen(true)
  }

  const closeFormDialog = () => {
    if (submitting) return
    setFormOpen(false)
    setFormErrors({})
  }

  const openDeleteDialog = (operator: Operator) => {
    setOperatorToDelete(operator)
    setDeleteOpen(true)
  }

  const closeDeleteDialog = () => {
    if (deleting) return
    setDeleteOpen(false)
    setOperatorToDelete(null)
  }

  const handleSubmit = async () => {
    const validation = operatorFormSchema.safeParse(formState)
    if (!validation.success) {
      const fieldErrors = validation.error.flatten().fieldErrors
      const nextErrors: OperatorFormErrors = {}

      if (fieldErrors.first_name?.[0]) nextErrors.first_name = fieldErrors.first_name[0]
      if (fieldErrors.phone?.[0]) nextErrors.phone = fieldErrors.phone[0]
      if (fieldErrors.email?.[0]) nextErrors.email = fieldErrors.email[0]
      if (fieldErrors.notes?.[0]) nextErrors.notes = fieldErrors.notes[0]
      if (fieldErrors.work_hours_per_day?.[0])
        nextErrors.work_hours_per_day = fieldErrors.work_hours_per_day[0]
      if (fieldErrors.hourly_rate?.[0]) nextErrors.hourly_rate = fieldErrors.hourly_rate[0]
      if (fieldErrors.password?.[0]) nextErrors.password = fieldErrors.password[0]

      setFormErrors(nextErrors)
      show('Verifică datele introduse în formular.', 'warning')
      return
    }

    setFormErrors({})
    const parsedValues = validation.data
    const payload = {
      first_name: parsedValues.first_name,
      last_name: parsedValues.last_name,
      phone: parsedValues.phone,
      email: parsedValues.email,
      notes: parsedValues.notes,
      work_hours_per_day: workHoursFromForm(parsedValues.work_hours_per_day),
      hourly_rate: hourlyRateFromForm(parsedValues.hourly_rate),
    }

    try {
      if (formMode === 'create') {
        const created = await createOperator.mutateAsync({
          ...payload,
          password: parsedValues.password || undefined,
        })
        show(
          parsedValues.password
            ? `Operatorul a fost creat. Intră cu ${loginOf(created)} și parola provizorie.`
            : 'Operatorul a fost creat.',
          'success'
        )
      } else if (formMode === 'edit' && selectedOperator) {
        await updateOperator.mutateAsync({ id: String(selectedOperator.id), payload })
        show('Operatorul a fost actualizat.', 'success')
      }
      setFormOpen(false)
    } catch (error) {
      show(getApiErrorMessage(error, 'Nu am putut salva operatorul.'), 'error')
    }
  }

  const handleDeleteConfirm = async () => {
    if (!operatorToDelete) return

    try {
      await deleteOperator.mutateAsync(String(operatorToDelete.id))
      show('Operatorul a fost șters, iar contul lui a fost dezactivat.', 'success')
      closeDeleteDialog()
    } catch (error) {
      show(getApiErrorMessage(error, 'Nu am putut șterge operatorul.'), 'error')
    }
  }

  const handleDisable = async (operator: Operator) => {
    try {
      await disableOperator.mutateAsync(String(operator.id))
      show(`Operatorul „${operator.name}" a fost dezactivat.`, 'success')
    } catch (error) {
      show(getApiErrorMessage(error, 'Nu am putut dezactiva operatorul.'), 'error')
    }
  }

  const handleSetPassword = async (password: string) => {
    if (!passwordFor) return
    try {
      const updated = await setOperatorPassword.mutateAsync({ id: passwordFor.id, password })
      show(
        `Parola provizorie e setată. ${updated.name} intră cu ${loginOf(updated)} și o schimbă la prima intrare.`,
        'success'
      )
      setPasswordFor(null)
    } catch (error) {
      show(getApiErrorMessage(error, 'Nu am putut seta parola.'), 'error')
    }
  }

  const handleEnable = async (operator: Operator) => {
    try {
      await enableOperator.mutateAsync(String(operator.id))
      show(`Operatorul „${operator.name}" a fost reactivat.`, 'success')
    } catch (error) {
      show(getApiErrorMessage(error, 'Nu am putut reactiva operatorul.'), 'error')
    }
  }

  return (
    <Box sx={{ p: { xs: 2, md: 4 } }}>
      <OperatorsPageHeader onCreate={openCreateDialog} canWrite={canWrite} />

      <Box sx={{ mb: 2 }}>
        <TextField
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          label="Caută operator"
          placeholder="după nume, telefon sau email"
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
      </Box>

      {isPending ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress size={28} />
        </Box>
      ) : (
        <OperatorsTable
          onResetSearch={searching ? () => setSearch('') : undefined}
          operators={filteredOperators}
          isLoading={isPending}
          footer={<TablePaginationBar pagination={pagination} total={operatorsPage?.total} />}
          canWrite={canWrite}
          canDelete={canWrite}
          canDisable={canWrite}
          onView={openViewDialog}
          onEdit={openEditDialog}
          onDelete={openDeleteDialog}
          onDisable={handleDisable}
          onEnable={handleEnable}
          onSetPassword={setPasswordFor}
        />
      )}

      {passwordFor && (
        <OperatorPasswordDialog
          operator={passwordFor}
          submitting={setOperatorPassword.isPending}
          onClose={() => setPasswordFor(null)}
          onSubmit={handleSetPassword}
        />
      )}

      <OperatorFormModal
        open={formOpen}
        mode={formMode}
        formState={formState}
        errors={formErrors}
        submitting={submitting}
        onClose={closeFormDialog}
        onSubmit={handleSubmit}
        onChange={setFormState}
      />

      <ModalConfirmAction
        open={deleteOpen}
        title="Șterge operator"
        description={
          operatorToDelete
            ? `Confirmi ștergerea operatorului „${operatorToDelete.name}"? Contul lui se dezactivează, iar lucrările îl păstrează ca operator.`
            : ''
        }
        confirmText="Șterge"
        loading={deleting}
        onClose={closeDeleteDialog}
        onConfirm={handleDeleteConfirm}
      />
    </Box>
  )
}
