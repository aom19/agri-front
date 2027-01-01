import { useNavigate } from 'react-router-dom'
import {
  Alert,
  Box,
  Card,
  CircularProgress,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '@mui/material'
import ResponsiveTable from '../../../components/ResponsiveTable'
import { usePlannedNeedWorks } from '../../../hooks/useResources'
import { formatDate } from '../../../utils/dateFormat'
import { formatStockQuantity } from '../../../utils/stockMovements'

/** Lucrările nefinalizate care cer resursa, în ordinea în care se fac (T153). */
export default function PlannedWorksTab({
  resourceId,
  unit,
}: {
  resourceId: number
  unit: string
}) {
  const navigate = useNavigate()
  const { data: works, isPending, isError } = usePlannedNeedWorks(resourceId)

  if (isPending) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
        <CircularProgress size={28} />
      </Box>
    )
  }
  if (isError) return <Alert severity="error">Nu am putut citi lucrările planificate.</Alert>
  if (works.length === 0) {
    return <Alert severity="info">Nicio lucrare planificată nu cere această resursă.</Alert>
  }
  return (
    <Card>
      <ResponsiveTable size="small">
        <TableHead>
          <TableRow>
            <TableCell>Lucrare</TableCell>
            <TableCell>Teren</TableCell>
            <TableCell>Data</TableCell>
            <TableCell align="right">Necesar</TableCell>
            <TableCell>Stocul</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {works.map((work) => (
            <TableRow
              key={work.operation_id}
              hover
              onClick={() => navigate(`/field-operations/${work.operation_id}`)}
              sx={{ cursor: 'pointer' }}
            >
              <TableCell sx={{ fontWeight: 600 }}>{work.name}</TableCell>
              <TableCell>{work.field_name}</TableCell>
              <TableCell>
                {work.status === 'in_progress' ? 'în lucru' : formatDate(work.planned_start_at)}
              </TableCell>
              <TableCell align="right">
                {formatStockQuantity(work.quantity)} {unit}
              </TableCell>
              <TableCell sx={work.covered ? undefined : { color: 'error.main', fontWeight: 700 }}>
                {work.covered ? 'ajunge' : 'nu ajunge'}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </ResponsiveTable>
    </Card>
  )
}
