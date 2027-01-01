import { Alert } from '@mui/material'
import type { OperationTemplate } from '../../../api/operation.api'
import { useHasPermission } from '../../../hooks/usePermissions'
import { usePlannedNeeds, useResources } from '../../../hooks/useResources'
import { formatQuantity } from '../completion.helpers'

type PlannedStockAlertProps = {
  template: OperationTemplate
  areaHa: number | null
  operationId?: number | null
}

/**
 * Resursele care nu ajung pentru lucrarea din formular împreună cu celelalte lucrări planificate
 * (T153). Sămânța care nu ajunge nici singură o arată deja secțiunea semănatului.
 */
export default function PlannedStockAlert({
  template,
  areaHa,
  operationId,
}: PlannedStockAlertProps) {
  const canSeeStock = useHasPermission('resources:read')
  const { data: needs } = usePlannedNeeds(operationId, canSeeStock)
  const { data: stock } = useResources({}, canSeeStock)
  if (!needs || !stock || !areaHa) return null

  const short = (template.resources ?? []).flatMap((norm) => {
    const item = stock.find((resource) => resource.id === norm.resource_id)
    if (!item) return []
    const own = norm.quantity_per_unit * areaHa
    const others = needs.find((need) => need.resource_id === item.id)?.needed ?? 0
    const missing = own + others - item.quantity
    if (missing <= 0.0005 || (item.category === 'seed' && others === 0)) return []
    return [{ item, own, others, missing }]
  })
  if (short.length === 0) return null

  return (
    <Alert severity="warning">
      {short.map(({ item, own, others, missing }) => (
        <div key={item.id}>
          {item.name}: lucrarea cere {formatQuantity(own)} {item.unit}
          {others > 0 && `, celelalte lucrări planificate ${formatQuantity(others)} ${item.unit}`},
          în stoc sunt {formatQuantity(item.quantity)} {item.unit}. Mai trebuie{' '}
          {formatQuantity(missing)} {item.unit}.
        </div>
      ))}
    </Alert>
  )
}
