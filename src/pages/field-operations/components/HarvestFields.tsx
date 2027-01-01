import { Checkbox, FormControlLabel, Stack, TextField, Typography } from '@mui/material'
import type { WorkHarvest } from '../../../api/crops.api'
import { formatQuantity, toNumber } from '../completion.helpers'

type HarvestFieldsProps = {
  harvest: WorkHarvest
  quantity: string
  toStock: boolean
  optional?: boolean
  onQuantityChange: (value: string) => void
  onToStockChange: (value: boolean) => void
}

/** Producția unei lucrări de recoltat; se adaugă la cea a culturii și, cu bifa, în stoc (T152). */
export default function HarvestFields({
  harvest,
  quantity,
  toStock,
  optional = false,
  onQuantityChange,
  onToStockChange,
}: HarvestFieldsProps) {
  const value = toNumber(quantity)
  const before = harvest.production_total ?? 0
  const after = value == null ? null : Math.max(before - (harvest.quantity ?? 0) + value, 0)
  // randamentul arată imediat o greșeală de unitate (kg în loc de tone)
  const perHa = value != null && harvest.area_ha ? value / harvest.area_ha : null

  return (
    <Stack spacing={1}>
      <TextField
        label={`Producția acestei lucrări (${harvest.unit})`}
        value={quantity}
        onChange={(event) => onQuantityChange(event.target.value)}
        size="small"
        fullWidth
        slotProps={{ htmlInput: { inputMode: 'decimal' } }}
        helperText={
          value == null
            ? optional
              ? 'Dacă nu s-a cântărit încă, lasă gol și completează mai târziu, din pagina lucrării'
              : undefined
            : perHa != null
              ? `${formatQuantity(Math.round(perHa * 100) / 100)} ${harvest.unit}/ha`
              : undefined
        }
      />
      {value != null && (
        <>
          <Typography sx={{ fontSize: '0.85rem' }}>
            {harvest.crop_name}: {formatQuantity(before)} {harvest.unit} acum,{' '}
            <strong>
              {formatQuantity(after ?? 0)} {harvest.unit}
            </strong>{' '}
            după salvare.
          </Typography>
          <FormControlLabel
            control={
              <Checkbox
                size="small"
                checked={toStock}
                onChange={(event) => onToStockChange(event.target.checked)}
              />
            }
            label={`Pune producția în stoc (acum în stoc din această cultură: ${formatQuantity(harvest.recorded_quantity)} ${harvest.unit})`}
          />
        </>
      )}
    </Stack>
  )
}
