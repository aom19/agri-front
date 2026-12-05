import { CloseOutlined } from '@mui/icons-material'
import { Dialog, DialogContent, DialogTitle, IconButton, Typography } from '@mui/material'
import type { Resource } from '../../api/resource.api'
import type { ManualStockMovementReason } from '../../api/stockMovement.api'
import { resourceUnitLabel } from '../../schemas/resource.schema'
import { formatLei, formatStockQuantity, stockMovementReasonMeta } from '../../utils/stockMovements'
import StockMovementForm from './StockMovementForm'

type StockMovementFormDialogProps = {
  resource: Resource | null
  /** Un singur motiv (achiziție rapidă, inventar) sau, fără el, toate. */
  reason?: ManualStockMovementReason
  onClose: () => void
}

/** Fereastra unei mișcări pe o resursă: „Achiziție rapidă” sau „Inventar” din lista de stocuri. */
export default function StockMovementFormDialog({
  resource,
  reason,
  onClose,
}: StockMovementFormDialogProps) {
  const unit = resourceUnitLabel(resource?.unit)
  return (
    <Dialog open={resource != null} onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle component="div" sx={{ pr: 6 }}>
        <Typography sx={{ color: 'text.secondary', fontSize: '0.78rem', fontWeight: 700 }}>
          {reason ? stockMovementReasonMeta[reason].label : 'Mișcare de stoc'}
        </Typography>
        <Typography sx={{ fontWeight: 900, fontSize: '1.3rem' }}>{resource?.name}</Typography>
        {resource && (
          <Typography sx={{ color: 'text.secondary', fontSize: '0.85rem' }}>
            Stoc curent: {formatStockQuantity(resource.quantity)} {unit}
            {' · preț mediu '}
            {resource.price_per_unit > 0 ? `${formatLei(resource.price_per_unit)} / ${unit}` : '–'}
          </Typography>
        )}
        <IconButton
          aria-label="Închide"
          onClick={onClose}
          sx={{ position: 'absolute', right: 12, top: 12 }}
        >
          <CloseOutlined />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ pb: 3 }}>
        {resource && (
          <StockMovementForm
            key={`${resource.id}-${reason ?? ''}`}
            resource={resource}
            reasons={reason ? [reason] : undefined}
            initialReason={reason}
            onSaved={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
