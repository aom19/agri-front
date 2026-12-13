import { DeleteOutlined, EditOutlined, VisibilityOutlined } from '@mui/icons-material'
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
import type { Role } from '../../../../api/roles.api'
import ResponsiveTable from '../../../../components/ResponsiveTable'
import ListEmptyState from '../../../../components/ListEmptyState'
import { dataScopeLabels } from '../rolePermissions'

type RolesTableProps = {
  roles: Role[]
  isLoading: boolean
  canWrite: boolean
  onView: (role: Role) => void
  onEdit: (role: Role) => void
  onDelete: (role: Role) => void
  /** Golește căutarea; lipsește când nu e nicio căutare activă (T109). */
  onResetSearch?: () => void
}

export default function RolesTable({
  roles,
  isLoading,
  canWrite,
  onView,
  onEdit,
  onDelete,
  onResetSearch,
}: RolesTableProps) {
  return (
    <Card>
      <CardContent>
        <ResponsiveTable>
          <TableHead>
            <TableRow>
              <TableCell>
                <Typography sx={{ fontWeight: 700 }}>Nume</Typography>
              </TableCell>
              <TableCell>
                <Typography sx={{ fontWeight: 700 }}>Ce date vede</Typography>
              </TableCell>
              <TableCell>
                <Typography sx={{ fontWeight: 700 }}>Conturi</Typography>
              </TableCell>
              <TableCell>
                <Typography sx={{ fontWeight: 700 }}>Descriere</Typography>
              </TableCell>
              <TableCell align="right">
                <Typography sx={{ fontWeight: 700 }}>Acțiuni</Typography>
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {roles.map((role) => (
              <TableRow key={role.id} hover>
                <TableCell sx={{ fontWeight: 600 }}>{role.name}</TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    variant="outlined"
                    color={role.data_scope === 'all' ? 'success' : 'default'}
                    label={dataScopeLabels[role.data_scope]}
                  />
                </TableCell>
                <TableCell>{role.user_count}</TableCell>
                <TableCell sx={{ color: 'text.secondary' }}>{role.description || '—'}</TableCell>
                <TableCell align="right">
                  <Tooltip title="Vezi permisiunile rolului">
                    <IconButton
                      size="small"
                      onClick={() => onView(role)}
                      aria-label="Vezi permisiunile rolului"
                    >
                      <VisibilityOutlined fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  {canWrite && !role.locked && (
                    <Tooltip title="Editează rolul">
                      <IconButton
                        size="small"
                        onClick={() => onEdit(role)}
                        aria-label={`Editează rolul ${role.name}`}
                      >
                        <EditOutlined fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}
                  {canWrite && !role.system && (
                    <Tooltip
                      title={
                        role.user_count > 0
                          ? 'Rolul e folosit: dă întâi alt rol conturilor lui'
                          : 'Șterge rolul'
                      }
                    >
                      <span>
                        <IconButton
                          size="small"
                          color="error"
                          disabled={role.user_count > 0}
                          onClick={() => onDelete(role)}
                          aria-label={`Șterge rolul ${role.name}`}
                        >
                          <DeleteOutlined fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                  )}
                </TableCell>
              </TableRow>
            ))}

            {roles.length === 0 && !isLoading && (
              <TableRow>
                <TableCell colSpan={5}>
                  <Box sx={{ py: 3, textAlign: 'center', color: 'text.secondary' }}>
                    <ListEmptyState emptyText="Nu există roluri." onReset={onResetSearch} />
                  </Box>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </ResponsiveTable>
      </CardContent>
    </Card>
  )
}
