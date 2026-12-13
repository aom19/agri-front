import type { ReactNode } from 'react'
import {
  BlockOutlined,
  CheckCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  KeyOutlined,
  VisibilityOutlined,
} from '@mui/icons-material'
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
import type { Operator } from '../../../api/operator.api'
import ResponsiveTable from '../../../components/ResponsiveTable'
import ListEmptyState from '../../../components/ListEmptyState'

type OperatorsTableProps = {
  operators: Operator[]
  isLoading: boolean
  canWrite: boolean
  canDelete: boolean
  canDisable: boolean
  onView: (operator: Operator) => void
  onEdit: (operator: Operator) => void
  onDelete: (operator: Operator) => void
  onDisable: (operator: Operator) => void
  onEnable: (operator: Operator) => void
  /** Parola provizorie (T68). */
  onSetPassword: (operator: Operator) => void
  /** Sub tabel, în același card (ex. paginarea). */
  footer?: ReactNode
  /** Golește căutarea; lipsește când nu e nicio căutare activă (T109). */
  onResetSearch?: () => void
}

function statusColor(status: string): 'success' | 'default' {
  return status === 'active' ? 'success' : 'default'
}

function statusLabel(status: string): string {
  return status === 'active' ? 'Activ' : 'Inactiv'
}

/** Dacă operatorul se poate autentifica (T68). */
function AccessChip({ operator }: { operator: Operator }) {
  if (!operator.can_log_in) {
    return <Chip label="Fără acces" size="small" variant="outlined" />
  }
  if (operator.must_change_password) {
    return <Chip label="Parolă provizorie" size="small" color="info" variant="outlined" />
  }
  return <Chip label="Are acces" size="small" color="success" variant="outlined" />
}

export default function OperatorsTable({
  operators,
  isLoading,
  canWrite,
  canDelete,
  canDisable,
  onView,
  onEdit,
  onDelete,
  onDisable,
  onEnable,
  onSetPassword,
  footer,
  onResetSearch,
}: OperatorsTableProps) {
  return (
    <Card>
      <CardContent>
        <ResponsiveTable cardsBelow="lg">
          <TableHead>
            <TableRow>
              <TableCell>
                <Typography sx={{ fontWeight: 700 }}>Nume</Typography>
              </TableCell>
              <TableCell>
                <Typography sx={{ fontWeight: 700 }}>Telefon</Typography>
              </TableCell>
              <TableCell>
                <Typography sx={{ fontWeight: 700 }}>Email</Typography>
              </TableCell>
              <TableCell>
                <Typography sx={{ fontWeight: 700 }}>Status</Typography>
              </TableCell>
              <TableCell>
                <Typography sx={{ fontWeight: 700 }}>Acces</Typography>
              </TableCell>
              <TableCell align="right">
                <Typography sx={{ fontWeight: 700 }}>Acțiuni</Typography>
              </TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {operators.map((operator) => (
              <TableRow key={operator.id} hover>
                <TableCell>{operator.name}</TableCell>
                <TableCell>{operator.phone || '-'}</TableCell>
                <TableCell>{operator.email || '-'}</TableCell>
                <TableCell>
                  <Chip
                    label={statusLabel(operator.status)}
                    size="small"
                    color={statusColor(operator.status)}
                  />
                </TableCell>
                <TableCell>
                  <AccessChip operator={operator} />
                </TableCell>
                <TableCell align="right">
                  <Tooltip title="Vezi detalii">
                    <IconButton
                      size="small"
                      onClick={() => onView(operator)}
                      aria-label="Vezi detalii"
                    >
                      <VisibilityOutlined fontSize="small" />
                    </IconButton>
                  </Tooltip>

                  {canWrite && (
                    <Tooltip title="Editează operatorul">
                      <IconButton
                        size="small"
                        onClick={() => onEdit(operator)}
                        aria-label="Editează operatorul"
                      >
                        <EditOutlined fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}

                  {canWrite && operator.status === 'active' && (
                    <Tooltip title="Parolă provizorie">
                      <IconButton
                        size="small"
                        onClick={() => onSetPassword(operator)}
                        aria-label="Parolă provizorie"
                      >
                        <KeyOutlined fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}

                  {canDisable && operator.status === 'active' && (
                    <Tooltip title="Dezactivează operatorul">
                      <IconButton
                        size="small"
                        color="warning"
                        onClick={() => onDisable(operator)}
                        aria-label="Dezactivează operatorul"
                      >
                        <BlockOutlined fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}

                  {canDisable && operator.status === 'inactive' && (
                    <Tooltip title="Reactivează operatorul">
                      <IconButton
                        size="small"
                        color="success"
                        onClick={() => onEnable(operator)}
                        aria-label="Reactivează operatorul"
                      >
                        <CheckCircleOutlined fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}

                  {canDelete && (
                    <Tooltip title="Șterge operatorul">
                      <IconButton
                        size="small"
                        color="error"
                        onClick={() => onDelete(operator)}
                        aria-label="Șterge operatorul"
                      >
                        <DeleteOutlined fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}
                </TableCell>
              </TableRow>
            ))}

            {operators.length === 0 && !isLoading && (
              <TableRow>
                <TableCell colSpan={6}>
                  <Box sx={{ py: 3, textAlign: 'center', color: 'text.secondary' }}>
                    <ListEmptyState emptyText="Nu există operatori încă." onReset={onResetSearch} />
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
