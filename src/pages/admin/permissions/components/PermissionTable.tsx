import {
  ArrowDownwardOutlined,
  ArrowUpwardOutlined,
  FilterAltOutlined,
  InfoOutlined,
} from '@mui/icons-material'
import {
  Box,
  Card,
  CardContent,
  CircularProgress,
  IconButton,
  Stack,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material'
import ResponsiveTable from '../../../../components/ResponsiveTable'
import ListEmptyState from '../../../../components/ListEmptyState'

export type Permission = {
  id: number
  name: string
  description: string
}

type PermissionTableProps = {
  permissions: Permission[]
  isLoading: boolean
  sortBy: 'name' | 'id'
  sortOrder: 'asc' | 'desc'
  onOpenFilters: () => void
  onSortClick: (column: 'name' | 'id') => void
  onOpenDetails: (permission: Permission) => void
  /** Golește căutarea; lipsește când nu e nicio căutare activă (T109). */
  onResetSearch?: () => void
}

export default function PermissionTable({
  permissions,
  isLoading,
  sortBy,
  sortOrder,
  onOpenFilters,
  onSortClick,
  onOpenDetails,
  onResetSearch,
}: PermissionTableProps) {
  return (
    <Card>
      <CardContent sx={{ p: 0 }}>
        {isLoading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
            <CircularProgress size={28} />
          </Box>
        ) : (
          <ResponsiveTable>
            <TableHead>
              <TableRow>
                <TableCell>
                  <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                    <Typography sx={{ fontSize: 17, fontWeight: 800, letterSpacing: 0.1 }}>
                      Permisiune
                    </Typography>
                    <Tooltip title="Deschide filtre">
                      <IconButton size="small" onClick={onOpenFilters}>
                        <FilterAltOutlined sx={{ fontSize: 18 }} />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Sortează după nume">
                      <IconButton size="small" onClick={() => onSortClick('name')}>
                        {sortBy === 'name' && sortOrder === 'desc' ? (
                          <ArrowDownwardOutlined sx={{ fontSize: 18 }} />
                        ) : (
                          <ArrowUpwardOutlined sx={{ fontSize: 18 }} />
                        )}
                      </IconButton>
                    </Tooltip>
                  </Stack>
                </TableCell>
                <TableCell>
                  <Typography sx={{ fontSize: 17, fontWeight: 800, letterSpacing: 0.1 }}>
                    Descriere
                  </Typography>
                </TableCell>
                <TableCell align="right">
                  <Typography sx={{ fontSize: 17, fontWeight: 800, letterSpacing: 0.1 }}>
                    Acțiuni
                  </Typography>
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {permissions.map((permission) => (
                <TableRow key={permission.id} hover>
                  <TableCell sx={{ fontWeight: 500 }}>{permission.name}</TableCell>
                  <TableCell sx={{ color: 'text.secondary' }}>
                    {permission.description || '—'}
                  </TableCell>
                  <TableCell align="right">
                    <Tooltip title="Vezi detalii">
                      <IconButton
                        size="small"
                        onClick={() => onOpenDetails(permission)}
                        aria-label="Vezi detalii"
                      >
                        <InfoOutlined fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
              {permissions.length === 0 && (
                <TableRow>
                  <TableCell colSpan={3}>
                    <Box sx={{ py: 3, textAlign: 'center', color: 'text.secondary' }}>
                      <ListEmptyState emptyText="Nu există permisiuni." onReset={onResetSearch} />
                    </Box>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </ResponsiveTable>
        )}
      </CardContent>
    </Card>
  )
}
