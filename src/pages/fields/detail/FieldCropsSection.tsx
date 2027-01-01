import {
  Box,
  CircularProgress,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import type { FieldCrop } from '../../../api/crops.api'
import FieldCropStatusChip from '../../crops/components/FieldCropStatusChip'
import { cropWithVariety } from '../../crops/components/cropFormat'
import { formatIsoDay } from '../../../utils/dateFormat'
import ResponsiveTable from '../../../components/ResponsiveTable'

type Props = {
  items: FieldCrop[]
  isLoading: boolean
}

const number = (value: number | null | undefined, digits = 1) =>
  value == null ? '-' : value.toLocaleString('ro-RO', { maximumFractionDigits: digits })

/** Culturile terenului pe sezoane, cea mai nouă prima (T48). */
export default function FieldCropsSection({ items, isLoading }: Props) {
  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
        <CircularProgress size={26} aria-label="Se încarcă culturile" />
      </Box>
    )
  }
  if (items.length === 0) {
    return (
      <Typography sx={{ color: 'text.secondary', py: 3, textAlign: 'center' }}>
        Terenul nu a avut încă nicio cultură.
      </Typography>
    )
  }
  const sorted = [...items].sort((a, b) => b.season_start.localeCompare(a.season_start))
  return (
    <TableContainer>
      <ResponsiveTable size="small" aria-label="Culturile terenului">
        <TableHead>
          <TableRow>
            <TableCell>Sezon</TableCell>
            <TableCell>Cultură</TableCell>
            <TableCell>Status</TableCell>
            <TableCell align="right">Suprafață</TableCell>
            <TableCell>Semănat</TableCell>
            <TableCell>Recoltat</TableCell>
            <TableCell align="right">Producție</TableCell>
            <TableCell align="right">Randament</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {sorted.map((item) => (
            <TableRow key={item.id}>
              <TableCell sx={{ whiteSpace: 'nowrap' }}>{item.season_name}</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>{cropWithVariety(item)}</TableCell>
              <TableCell>
                <FieldCropStatusChip item={item} />
              </TableCell>
              <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                {item.planted_area_ha != null ? `${number(item.planted_area_ha, 2)} ha` : '-'}
              </TableCell>
              <TableCell>{formatIsoDay(item.planted_at)}</TableCell>
              <TableCell>{formatIsoDay(item.harvested_at)}</TableCell>
              <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                {item.production_total != null
                  ? `${number(item.production_total)} ${item.yield_unit}`
                  : '-'}
              </TableCell>
              <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                {item.yield_per_ha != null
                  ? `${number(item.yield_per_ha, 2)} ${item.yield_unit}/ha`
                  : '-'}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </ResponsiveTable>
    </TableContainer>
  )
}
