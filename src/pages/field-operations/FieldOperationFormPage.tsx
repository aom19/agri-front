import { useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowBackOutlined } from '@mui/icons-material'
import {
  Box,
  Button,
  CircularProgress,
  IconButton,
  Paper,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material'
import { useHasPermission } from '../../hooks/usePermissions'
import { useFields } from '../../hooks/useFields'
import { useMachines } from '../../hooks/useMachines'
import { useImplements } from '../../hooks/useImplements'
import { useOperators } from '../../hooks/useOperators'
import { useOperationTemplates } from '../../hooks/useOperations'
import { useFieldCrops } from '../../hooks/useCrops'
import {
  useCreateFieldOperation,
  useFieldOperation,
  useUpdateFieldOperation,
} from '../../hooks/useFieldOperations'
import { useNotificationStore } from '../../store/notification.store'
import { getApiErrorMessage } from '../../utils/getApiErrorMessage'
import { FieldOperationForm } from './components'
import {
  fieldOperationToFormState,
  formStateToPayload,
  initialFieldOperationFormState,
  isClosedOperation,
  validateFieldOperation,
  withFieldArea,
  type FieldOperationFormErrors,
  type FieldOperationFormMode,
  type FieldOperationFormState,
} from './formState'
import { safeReturnPath } from '../../utils/returnPath'

type Props = {
  mode: FieldOperationFormMode
}

export default function FieldOperationFormPage({ mode }: Props) {
  const params = useParams<{ id: string }>()
  const navigate = useNavigate()
  const show = useNotificationStore((s) => s.show)
  const canWrite = useHasPermission('field_operations:write')

  const id = params.id ? Number(params.id) : null
  const isEdit = mode === 'edit'
  const isView = mode === 'view'
  const isCreate = mode === 'create'

  const { data: existing, isPending: loadingExisting } = useFieldOperation(isCreate ? null : id)

  const { data: fields } = useFields()
  const { data: machines } = useMachines()
  const { data: implementsData } = useImplements()
  const { data: operators } = useOperators()
  const { data: templates } = useOperationTemplates()
  const { data: fieldCrops } = useFieldCrops()

  const createMutation = useCreateFieldOperation()
  const updateMutation = useUpdateFieldOperation()
  const submitting = createMutation.isPending || updateMutation.isPending

  const [searchParams] = useSearchParams()
  // din calendar (T78): ziua, programul fermei și operatorul sau utilajul rândului vin precompletate
  const [formState, setFormState] = useState<FieldOperationFormState>(() =>
    isCreate ? prefilledFormState(searchParams) : initialFieldOperationFormState
  )
  const [formErrors, setFormErrors] = useState<FieldOperationFormErrors>({})
  const [loadedId, setLoadedId] = useState<number | null>(null)

  // terenul din adresă: suprafața lui ajunge în formular când lista de terenuri e încărcată; o
  // singură dată, ca o suprafață ștearsă de utilizator să rămână ștearsă (T94)
  const [areaPrefilled, setAreaPrefilled] = useState(false)
  if (isCreate && !areaPrefilled && fields) {
    setAreaPrefilled(true)
    setFormState((state) => withFieldArea(state, fields))
  }

  if (existing && existing.id !== loadedId) {
    setLoadedId(existing.id)
    setFormState(fieldOperationToFormState(existing))
  }

  const title = useMemo(() => {
    if (isView) return 'Detalii operațiune'
    if (isEdit) return 'Editează operațiunea'
    return 'Operațiune nouă'
  }, [isEdit, isView])

  const returnTo = safeReturnPath(searchParams.get('return'))
  const goBack = () => navigate(returnTo ?? '/field-operations')

  const handleSubmit = async () => {
    const fieldArea = fields?.find((f) => f.id === formState.field_id)?.area_ha
    // la o lucrare încheiată celelalte câmpuri sunt blocate, deci utilizatorul n-ar avea ce corecta
    const errors =
      isEdit && isClosedOperation(existing?.status)
        ? {}
        : validateFieldOperation(formState, fieldArea)
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors)
      show('Verifică datele introduse.', 'warning')
      return
    }
    setFormErrors({})
    const payload = formStateToPayload(formState)
    try {
      if (isCreate) {
        await createMutation.mutateAsync(payload)
        show('Operațiunea a fost creată.', 'success')
      } else if (isEdit && id != null) {
        await updateMutation.mutateAsync({ id, payload })
        show('Operațiunea a fost actualizată.', 'success')
      }
      goBack()
    } catch (error) {
      show(getApiErrorMessage(error, 'Nu am putut salva operațiunea.'), 'error')
    }
  }

  const loading = !isCreate && loadingExisting

  return (
    <Box sx={{ p: { xs: 2, md: 4 }, maxWidth: 1200, mx: 'auto', width: '100%' }}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 2 }}>
        <Tooltip title="Înapoi la listă">
          <IconButton onClick={goBack} aria-label="Înapoi">
            <ArrowBackOutlined />
          </IconButton>
        </Tooltip>
        <Typography sx={{ fontSize: '1.35rem', fontWeight: 700, color: '#0d1f17' }}>
          {title}
        </Typography>
      </Stack>

      <Paper sx={{ p: { xs: 2, md: 3 } }}>
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress size={28} />
          </Box>
        ) : (
          <>
            <FieldOperationForm
              mode={mode}
              state={formState}
              errors={formErrors}
              fields={fields ?? []}
              operationTemplates={templates ?? []}
              machines={machines ?? []}
              implementItems={implementsData ?? []}
              operators={operators ?? []}
              fieldCrops={fieldCrops ?? []}
              operationId={id}
              savedStatus={existing?.status}
              onChange={setFormState}
            />

            <Stack direction="row" spacing={1.5} sx={{ mt: 3, justifyContent: 'flex-end' }}>
              <Button onClick={goBack} disabled={submitting}>
                {isView ? 'Închide' : 'Anulează'}
              </Button>
              {!isView && canWrite && (
                <Button variant="contained" onClick={handleSubmit} disabled={submitting}>
                  {submitting ? 'Se salvează…' : isEdit ? 'Salvează' : 'Creează'}
                </Button>
              )}
            </Stack>
          </>
        )}
      </Paper>
    </Box>
  )
}

const LOCAL_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/
const ID = /^\d+$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Lucrare nouă cu începutul, sfârșitul, operatorul sau utilajul din adresă (calendarul, T78) sau
 * cu terenul (pagina terenului, T48).
 */
function prefilledFormState(params: URLSearchParams): FieldOperationFormState {
  const value = (key: string, pattern: RegExp) => {
    const raw = params.get(key) ?? ''
    return pattern.test(raw) ? raw : ''
  }
  return {
    ...initialFieldOperationFormState,
    planned_start_at: value('start', LOCAL_DATE_TIME),
    planned_end_at: value('end', LOCAL_DATE_TIME),
    operator_id: value('operator_id', ID),
    machine_id: value('machine_id', ID),
    field_id: value('field_id', UUID),
  }
}
