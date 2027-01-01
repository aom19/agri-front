import type { ReactNode } from 'react'
import {
  DeleteOutlined,
  EditOutlined,
  FilterAltOutlined,
  ArrowDownwardOutlined,
  ArrowUpwardOutlined,
  VisibilityOutlined,
} from '@mui/icons-material'
import {
  Box,
  Card,
  CardContent,
  Chip,
  IconButton,
  Stack,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material'
import type { Field } from '../../../api/fields.api'
import ResponsiveTable from '../../../components/ResponsiveTable'
import FieldLink from '../../../components/FieldLink'
import ListEmptyState from '../../../components/ListEmptyState'

type FieldsTableProps = {
  fields: Field[]
  isLoading: boolean
  totalFilteredArea: number
  sortBy: 'name' | 'area'
  sortOrder: 'asc' | 'desc'
  onOpenFilters: () => void
  onSortClick: (column: 'name' | 'area') => void
  onView: (field: Field) => void
  /** Editarea și ștergerea lipsesc fără dreptul de scriere pe terenuri (T103). */
  onEdit?: (field: Field) => void
  onDelete?: (id: string) => void
  /** Sub tabel, în același card (ex. paginarea). */
  footer?: ReactNode
  /** Golește căutarea și filtrele; lipsește când nu e niciuna activă (T109). */
  onResetSearch?: () => void
}

export default function FieldsTable({
  fields,
  isLoading,
  totalFilteredArea,
  sortBy,
  sortOrder,
  onOpenFilters,
  onSortClick,
  onView,
  onEdit,
  onDelete,
  footer,
  onResetSearch,
}: FieldsTableProps) {
  return (
    <Card>
      <CardContent sx={{ p: 0 }}>
        <ResponsiveTable cardsBelow="lg">
          <TableHead>
            <TableRow>
              <TableCell>
                <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                  <Typography sx={{ fontSize: 17, fontWeight: 800, letterSpacing: 0.1 }}>
                    Nume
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
                  Număr cadastral
                </Typography>
              </TableCell>
              <TableCell>
                <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                  <Typography sx={{ fontSize: 17, fontWeight: 800, letterSpacing: 0.1 }}>
                    Suprafață (ha)
                  </Typography>
                  <Tooltip title="Deschide filtre">
                    <IconButton size="small" onClick={onOpenFilters}>
                      <FilterAltOutlined sx={{ fontSize: 18 }} />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Sortează după suprafață">
                    <IconButton size="small" onClick={() => onSortClick('area')}>
                      {sortBy === 'area' && sortOrder === 'desc' ? (
                        <ArrowDownwardOutlined sx={{ fontSize: 18 }} />
                      ) : (
                        <ArrowUpwardOutlined sx={{ fontSize: 18 }} />
                      )}
                    </IconButton>
                  </Tooltip>
                </Stack>
              </TableCell>
              <TableCell align="right">
                <Typography sx={{ fontSize: 17, fontWeight: 800, letterSpacing: 0.1 }}>
                  Acțiuni
                </Typography>
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {fields.map((field) => (
              <TableRow key={field.id} hover>
                <TableCell sx={{ fontWeight: 600 }}>
                  <FieldLink fieldId={field.id} name={field.name} />
                  {!field.geometry && (
                    <Chip
                      label="fără contur"
                      size="small"
                      variant="outlined"
                      sx={{ ml: 1, height: 20, fontSize: '0.7rem' }}
                    />
                  )}
                </TableCell>
                <TableCell>{field.cadastral_number || '—'}</TableCell>
                <TableCell>{field.area_ha == null ? '—' : field.area_ha.toFixed(2)}</TableCell>
                <TableCell align="right">
                  <Tooltip title="Vizualizează terenul">
                    <IconButton onClick={() => onView(field)} aria-label="Vizualizează terenul">
                      <VisibilityOutlined fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  {onEdit && (
                    <IconButton onClick={() => onEdit(field)} aria-label="Editează terenul">
                      <EditOutlined fontSize="small" />
                    </IconButton>
                  )}
                  {onDelete && (
                    <IconButton
                      color="error"
                      onClick={() => onDelete(field.id)}
                      aria-label="Șterge terenul"
                    >
                      <DeleteOutlined fontSize="small" />
                    </IconButton>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {fields.length === 0 && !isLoading && (
              <TableRow>
                <TableCell colSpan={4}>
                  <Box sx={{ py: 3, textAlign: 'center', color: 'text.secondary' }}>
                    <ListEmptyState emptyText="Nu există terenuri încă." onReset={onResetSearch} />
                  </Box>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell sx={{ fontWeight: 700 }}>Total (filtrat)</TableCell>
              <TableCell />
              <TableCell sx={{ fontWeight: 700 }}>{totalFilteredArea.toFixed(2)} ha</TableCell>
              <TableCell />
            </TableRow>
          </TableFooter>
        </ResponsiveTable>
        {footer}
      </CardContent>
    </Card>
  )
}
