import type { ReactNode } from 'react'
import {
  DeleteOutlined,
  EditOutlined,
  ToggleOffOutlined,
  ToggleOnOutlined,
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
import type { Implement } from '../../../api/implement.api'
import {
  implementStatusOptions,
  implementTypeOptions,
  type ImplementStatusValue,
  type ImplementTypeValue,
} from '../../../schemas/implement.schema'
import ResponsiveTable from '../../../components/ResponsiveTable'
import ListEmptyState from '../../../components/ListEmptyState'

type ImplementsTableProps = {
  implementsData: Implement[]
  isLoading: boolean
  canWrite: boolean
  canDelete: boolean
  onView: (implementData: Implement) => void
  onEdit: (implementData: Implement) => void
  onDelete: (implementData: Implement) => void
  onToggleActive: (implementData: Implement) => void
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

const implementTypeLabelByValue = new Map(
  implementTypeOptions.map((option) => [option.value, option.label])
)
const implementStatusLabelByValue = new Map(
  implementStatusOptions.map((option) => [option.value, option.label])
)

export default function ImplementsTable({
  implementsData,
  isLoading,
  canWrite,
  canDelete,
  onView,
  onEdit,
  onDelete,
  onToggleActive,
  footer,
  onResetSearch,
}: ImplementsTableProps) {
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
                <Typography sx={{ fontWeight: 700 }}>Lățime / Capacitate</Typography>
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
            {implementsData.map((implementData) => {
              const isActive = implementData.status === 'active'

              return (
                <TableRow key={implementData.id} hover>
                  <TableCell>{implementData.code}</TableCell>
                  <TableCell>{implementData.name}</TableCell>
                  <TableCell>
                    <Chip
                      label={
                        implementTypeLabelByValue.get(implementData.type as ImplementTypeValue) ??
                        implementData.type
                      }
                      size="small"
                      variant="outlined"
                    />
                  </TableCell>
                  <TableCell>
                    {implementData.brand || '-'} / {implementData.model || '-'}
                  </TableCell>
                  <TableCell>
                    {implementData.working_width == null ? '-' : `${implementData.working_width} m`}{' '}
                    / {implementData.capacity == null ? '-' : implementData.capacity}
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={
                        implementStatusLabelByValue.get(
                          implementData.status as ImplementStatusValue
                        ) ?? implementData.status
                      }
                      size="small"
                      color={statusColor(implementData.status)}
                    />
                  </TableCell>
                  <TableCell align="right">
                    <Tooltip title="Vezi detalii">
                      <IconButton
                        size="small"
                        onClick={() => onView(implementData)}
                        aria-label="Vezi detalii"
                      >
                        <VisibilityOutlined fontSize="small" />
                      </IconButton>
                    </Tooltip>

                    {canWrite && (
                      <>
                        <Tooltip title="Editează echipamentul">
                          <IconButton
                            size="small"
                            onClick={() => onEdit(implementData)}
                            aria-label="Editează echipamentul"
                          >
                            <EditOutlined fontSize="small" />
                          </IconButton>
                        </Tooltip>

                        <Tooltip
                          title={isActive ? 'Dezactivează echipamentul' : 'Activează echipamentul'}
                        >
                          <IconButton
                            size="small"
                            color={isActive ? 'warning' : 'success'}
                            onClick={() => onToggleActive(implementData)}
                            aria-label={
                              isActive ? 'Dezactivează echipamentul' : 'Activează echipamentul'
                            }
                          >
                            {isActive ? (
                              <ToggleOffOutlined fontSize="small" />
                            ) : (
                              <ToggleOnOutlined fontSize="small" />
                            )}
                          </IconButton>
                        </Tooltip>
                      </>
                    )}

                    {canDelete && (
                      <Tooltip title="Șterge echipamentul">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => onDelete(implementData)}
                          aria-label="Șterge echipamentul"
                        >
                          <DeleteOutlined fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                  </TableCell>
                </TableRow>
              )
            })}

            {implementsData.length === 0 && !isLoading && (
              <TableRow>
                <TableCell colSpan={7}>
                  <Box sx={{ py: 3, textAlign: 'center', color: 'text.secondary' }}>
                    <ListEmptyState
                      emptyText="Nu există echipamente încă."
                      onReset={onResetSearch}
                    />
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
