import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  fieldOperationsApi,
  type FieldOperation,
  type FieldOperationSort,
} from '../../../api/fieldOperation.api'
import {
  FIELD_OPERATIONS_KEY,
  useFieldOperationStatusCounts,
} from '../../../hooks/useFieldOperations'
import { usePagedQuery } from '../../../hooks/usePagedQuery'
import { usePagination } from '../../../hooks/usePagination'
import { useWeatherWarnings } from '../../../hooks/useWeather'
import TablePaginationBar from '../../../components/TablePaginationBar'
import { FieldOperationsTable } from '../../field-operations/components'

type Props = {
  fieldId: string
  canWrite: boolean
}

/** Lucrările terenului, cu tab-urile de status ale listei de lucrări (T48). */
export default function FieldOperationsSection({ fieldId, canWrite }: Props) {
  const navigate = useNavigate()
  const [status, setStatus] = useState('')
  const [sort, setSort] = useState<FieldOperationSort | ''>('planned_desc')
  const { data: weatherWarnings } = useWeatherWarnings(canWrite)
  const warningsById = useMemo(
    () => new Map((weatherWarnings ?? []).map((w) => [w.field_operation_id, w])),
    [weatherWarnings]
  )

  const filters = useMemo(
    () => ({ field_id: fieldId, status: status || undefined }),
    [fieldId, status]
  )
  const countFilters = useMemo(() => ({ field_id: fieldId }), [fieldId])
  const { data: statusCounts } = useFieldOperationStatusCounts(countFilters)
  const pagination = usePagination({ filters, sort })
  const { data: page, isPending } = usePagedQuery(
    FIELD_OPERATIONS_KEY,
    fieldOperationsApi.getPage,
    {
      ...filters,
      sort: sort || undefined,
      ...pagination.params,
    }
  )

  return (
    <FieldOperationsTable
      items={page?.items ?? []}
      isLoading={isPending}
      canWrite={canWrite}
      canDelete={false}
      onView={(item: FieldOperation) => navigate(`/field-operations/${item.id}`)}
      onEdit={(item: FieldOperation) => navigate(`/field-operations/${item.id}/edit`)}
      onDelete={() => undefined}
      footer={<TablePaginationBar pagination={pagination} total={page?.total} />}
      emptyText="Nicio lucrare pe acest teren."
      status={status}
      onStatusChange={setStatus}
      statusCounts={statusCounts}
      sort={sort}
      onSortChange={setSort}
      weatherWarnings={warningsById}
    />
  )
}
