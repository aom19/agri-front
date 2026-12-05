import { ArrowDownwardOutlined, ArrowUpwardOutlined } from '@mui/icons-material'
import { Box, Chip, LinearProgress, Tooltip } from '@mui/material'
import type { Resource } from '../../api/resource.api'
import { resourceUnitLabel } from '../../schemas/resource.schema'
import {
  formatMoney,
  formatStockQuantity,
  lastPriceTrend,
  stockStatus,
  stockStatusMeta,
} from '../../utils/stockMovements'

type ResourceFigures = Pick<
  Resource,
  'quantity' | 'minimum_quantity' | 'unit' | 'price_per_unit' | 'last_purchase_price'
>

/** Starea stocului ca etichetă: OK, sub minim sau epuizat. */
export function StockStatusChip({ resource }: { resource: ResourceFigures }) {
  const meta = stockStatusMeta[stockStatus(resource)]
  return <Chip size="small" color={meta.color} label={meta.label} />
}

/**
 * Stocul cu un indicator față de minim: bara e plină la de două ori pragul minim; fără prag,
 * doar cantitatea.
 */
export function StockLevel({ resource }: { resource: ResourceFigures }) {
  const status = stockStatus(resource)
  const tracked = resource.minimum_quantity > 0
  const percent = tracked
    ? Math.min(100, (Math.max(resource.quantity, 0) / (resource.minimum_quantity * 2)) * 100)
    : 0
  return (
    <Box sx={{ minWidth: 0 }}>
      <Box component="span" sx={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
        {formatStockQuantity(resource.quantity)} {resourceUnitLabel(resource.unit)}
      </Box>
      {tracked && (
        <LinearProgress
          variant="determinate"
          value={percent}
          color={stockStatusMeta[status].color}
          aria-label="Stoc față de minim"
          sx={{ mt: 0.5, height: 4, borderRadius: 2, width: 90, maxWidth: '100%' }}
        />
      )}
    </Box>
  )
}

/** Ultimul preț de cumpărare, cu săgeată față de prețul mediu. */
export function LastPurchasePrice({ resource }: { resource: ResourceFigures }) {
  if (resource.last_purchase_price == null) return <span>–</span>
  const trend = lastPriceTrend(resource)
  const title =
    trend === 1
      ? 'Ultima achiziție a fost mai scumpă decât prețul mediu'
      : trend === -1
        ? 'Ultima achiziție a fost mai ieftină decât prețul mediu'
        : 'Egal cu prețul mediu'
  return (
    <Tooltip title={title}>
      <Box
        component="span"
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 0.25,
          whiteSpace: 'nowrap',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {formatMoney(resource.last_purchase_price)}
        {trend === 1 && (
          <ArrowUpwardOutlined sx={{ fontSize: 14, color: '#b91c1c' }} aria-label="mai scump" />
        )}
        {trend === -1 && (
          <ArrowDownwardOutlined sx={{ fontSize: 14, color: '#056849' }} aria-label="mai ieftin" />
        )}
      </Box>
    </Tooltip>
  )
}
