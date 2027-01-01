import { useState } from 'react'
import { Alert, Button } from '@mui/material'
import { useCrops, useSeasons } from '../../../hooks/useCrops'
import { useHasPermission } from '../../../hooks/usePermissions'
import FieldCropDialog from '../../crops/components/FieldCropDialog'

/**
 * Terenul nu are cultură deschisă, deci nu se pot planifica lucrări pe el (T150). Cultura se
 * atribuie pe loc, ca formularul început să nu se piardă.
 */
export default function MissingCropAlert({ fieldId }: { fieldId: string }) {
  const canAssign = useHasPermission('crops:write')
  const { data: seasons } = useSeasons()
  const { data: crops } = useCrops()
  const [open, setOpen] = useState(false)
  const ready = canAssign && (seasons ?? []).length > 0 && (crops ?? []).length > 0
  const activeSeason = seasons?.find((season) => season.is_active) ?? seasons?.[0]

  return (
    <>
      <Alert
        severity="warning"
        action={
          ready ? (
            <Button color="inherit" size="small" onClick={() => setOpen(true)}>
              Atribuie cultura
            </Button>
          ) : undefined
        }
      >
        Terenul nu are o cultură deschisă. Stabilește întâi cultura, apoi poți planifica lucrări pe
        el.
      </Alert>
      <FieldCropDialog
        open={open}
        item={null}
        defaultFieldId={fieldId}
        defaultSeasonId={activeSeason?.id ?? null}
        seasons={seasons ?? []}
        crops={crops ?? []}
        onClose={() => setOpen(false)}
      />
    </>
  )
}
