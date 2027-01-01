import { Alert } from '@mui/material'
import type { FieldCrop } from '../../../api/crops.api'
import type { OperationTemplate } from '../../../api/operation.api'
import { useHasPermission } from '../../../hooks/usePermissions'
import { useResources } from '../../../hooks/useResources'
import { formatQuantity } from '../completion.helpers'

type SeedPlanProps = {
  template: OperationTemplate
  crop: FieldCrop | null
  areaHa: number | null
}

/** La planificarea semănatului: ce hibrid se seamănă, câtă sămânță trebuie și dacă ajunge stocul. */
export default function SeedPlan({ template, crop, areaHa }: SeedPlanProps) {
  const canSeeStock = useHasPermission('resources:read')
  const { data: stock } = useResources({ category: 'seed' }, canSeeStock)
  const seeds = (template.resources ?? [])
    .filter((norm) => norm.resource?.category === 'seed')
    .map((norm) => {
      const item = stock?.find((resource) => resource.id === norm.resource_id)
      const needed = areaHa != null ? norm.quantity_per_unit * areaHa : null
      return {
        id: norm.resource_id,
        name: norm.resource?.name ?? '',
        unit: norm.resource?.unit ?? '',
        varietyId: item?.crop_variety_id ?? null,
        varietyName: item?.crop_variety_name ?? '',
        needed,
        stock: item?.quantity ?? null,
        short: needed != null && item != null && needed > item.quantity,
      }
    })
  const single = seeds.length === 1 ? seeds[0] : null
  const sownId = single?.varietyId ?? template.crop_variety_id ?? null
  const sownName = single?.varietyId ? single.varietyName : template.crop_variety_name
  // hibridul altei culturi nu ajunge pe teren; lista de template-uri spune deja că e pentru alta
  const sameCrop = crop != null && template.crop_id === crop.crop_id
  const differs =
    sameCrop && crop.variety_id != null && sownId != null && sownId !== crop.variety_id
  const fills = sameCrop && crop.variety_id == null && sownId != null
  if (seeds.length === 0 && !differs && !fills) return null

  return (
    <Alert severity={differs || seeds.some((seed) => seed.short) ? 'warning' : 'info'}>
      {seeds.map((seed) => (
        <div key={seed.id}>
          {[
            seed.name,
            seed.needed != null && `necesar ${formatQuantity(seed.needed)} ${seed.unit}`,
            seed.stock != null && `în stoc ${formatQuantity(seed.stock)} ${seed.unit}`,
          ]
            .filter(Boolean)
            .join(' · ')}
          {seed.short && ' · nu ajunge'}
        </div>
      ))}
      {differs &&
        `Pe cultură e ales hibridul ${crop.variety_name}, iar template-ul seamănă ${sownName}.`}
      {fills && `La finalizare, cultura primește hibridul ${sownName}.`}
    </Alert>
  )
}
