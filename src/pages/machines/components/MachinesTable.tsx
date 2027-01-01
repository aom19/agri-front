import type { ReactNode } from 'react'
import {
  DeleteOutlined,
  EditOutlined,
  LocalGasStationOutlined,
  VisibilityOutlined,
} from '@mui/icons-material'
import { Link as RouterLink } from 'react-router-dom'
import {
  Box,
  Card,
  CardContent,
  Chip,
  IconButton,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material'
import type { Machine } from '../../../api/machine.api'
import {
  fuelTypeOptions,
  machineStatusOptions,
  machineTypeOptions,
  type FuelTypeValue,
  type MachineStatusValue,
  type MachineTypeValue,
} from '../../../schemas/machine.schema'
import { useDataScope } from '../../../hooks/useProfile'
import ResponsiveTable from '../../../components/ResponsiveTable'
import ListEmptyState from '../../../components/ListEmptyState'

type MachinesTableProps = {
  machines: Machine[]
  isLoading: boolean
  canWrite: boolean
  canDelete: boolean
  onView: (machine: Machine) => void
  onEdit: (machine: Machine) => void
  onDelete: (machine: Machine) => void
  /** Sub tabel, în același card (ex. paginarea). */
  footer?: ReactNode
  /** Golește căutarea; lipsește când nu e nicio căutare activă (T109). */
  onResetSearch?: () => void
}

function statusColor(status: string): 'success' | 'warning' | 'default' {
  if (status === 'active') return 'success'
  if (status === 'maintenance') return 'warning'
  return 'default'
}

const machineTypeLabelByValue = new Map(
  machineTypeOptions.map((option) => [option.value, option.label])
)
const fuelTypeLabelByValue = new Map(fuelTypeOptions.map((option) => [option.value, option.label]))
const machineStatusLabelByValue = new Map(
  machineStatusOptions.map((option) => [option.value, option.label])
)

export default function MachinesTable({
  machines,
  isLoading,
  canWrite,
  canDelete,
  onView,
  onEdit,
  onDelete,
  footer,
  onResetSearch,
}: MachinesTableProps) {
  // alimentările arată activitatea întregii ferme (T148)
  const canSeeRefuels = useDataScope() === 'all'

  return (
    <Card>
      <CardContent>
        <ResponsiveTable cardsBelow="lg">
          <TableHead>
            <TableRow>
              <TableCell>
                <Typography sx={{ fontWeight: 700 }}>Cod</Typography>
              </TableCell>
              <TableCell>
                <Typography sx={{ fontWeight: 700 }}>Nume</Typography>
              </TableCell>
              <TableCell>
                <Typography sx={{ fontWeight: 700 }}>Tip</Typography>
              </TableCell>
              <TableCell>
                <Typography sx={{ fontWeight: 700 }}>Brand / Model</Typography>
              </TableCell>
              <TableCell>
                <Typography sx={{ fontWeight: 700 }}>Combustibil</Typography>
              </TableCell>
              <TableCell>
                <Typography sx={{ fontWeight: 700 }}>Status</Typography>
              </TableCell>
              <TableCell align="right">
                <Typography sx={{ fontWeight: 700 }}>Acțiuni</Typography>
              </TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {machines.map((machine) => (
              <TableRow key={machine.id} hover>
                <TableCell>{machine.code}</TableCell>
                <TableCell>{machine.name}</TableCell>
                <TableCell>
                  <Chip
                    label={
                      machineTypeLabelByValue.get(machine.type as MachineTypeValue) ?? machine.type
                    }
                    size="small"
                    variant="outlined"
                  />
                </TableCell>
                <TableCell>
                  {machine.brand || '-'} / {machine.model || '-'}
                </TableCell>
                <TableCell>
                  {fuelTypeLabelByValue.get((machine.fuel_type ?? '') as FuelTypeValue) ??
                    machine.fuel_type ??
                    '-'}
                </TableCell>
                <TableCell>
                  <Chip
                    label={
                      machineStatusLabelByValue.get(machine.status as MachineStatusValue) ??
                      machine.status
                    }
                    size="small"
                    color={statusColor(machine.status)}
                  />
                </TableCell>
                <TableCell align="right">
                  <Tooltip title="Vezi detalii">
                    <IconButton
                      size="small"
                      onClick={() => onView(machine)}
                      aria-label="Vezi detalii"
                    >
                      <VisibilityOutlined fontSize="small" />
                    </IconButton>
                  </Tooltip>

                  {canSeeRefuels && machine.fuel_type !== 'electric' && (
                    <Tooltip title="Alimentările mașinii">
                      <IconButton
                        size="small"
                        component={RouterLink}
                        to={`/refuels?machine_id=${machine.id}`}
                        aria-label="Alimentările mașinii"
                      >
                        <LocalGasStationOutlined fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}

                  {canWrite && (
                    <Tooltip title="Editează mașina">
                      <IconButton
                        size="small"
                        onClick={() => onEdit(machine)}
                        aria-label="Editează mașina"
                      >
                        <EditOutlined fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}

                  {canDelete && (
                    <Tooltip title="Șterge mașina">
                      <IconButton
                        size="small"
                        color="error"
                        onClick={() => onDelete(machine)}
                        aria-label="Șterge mașina"
                      >
                        <DeleteOutlined fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}
                </TableCell>
              </TableRow>
            ))}

            {machines.length === 0 && !isLoading && (
              <TableRow>
                <TableCell colSpan={7}>
                  <Box sx={{ py: 3, textAlign: 'center', color: 'text.secondary' }}>
                    <ListEmptyState emptyText="Nu există mașini încă." onReset={onResetSearch} />
                  </Box>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </ResponsiveTable>
        {footer}
      </CardContent>
    </Card>
  )
}
