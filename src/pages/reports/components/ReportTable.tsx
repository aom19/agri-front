import type { ReactNode } from 'react'
import { DownloadOutlined } from '@mui/icons-material'
import {
  Box,
  Button,
  Card,
  Stack,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import ResponsiveTable from '../../../components/ResponsiveTable'
import { cardsMedia } from '../../../components/responsiveTable.helpers'
import { downloadCsv, type CsvCell } from '../reportUtils'

export type ReportColumn<T> = {
  key: string
  label: string
  align?: 'left' | 'right' | 'center'
  render: (row: T) => ReactNode
  csv?: (row: T) => CsvCell
}

type ReportTableProps<T> = {
  title: string
  subtitle?: string
  /** Butoane lângă export. */
  action?: ReactNode
  columns: ReportColumn<T>[]
  rows: T[]
  rowKey: (row: T) => string | number
  csvName: string
  emptyText?: string
  maxHeight?: number
  onRowClick?: (row: T) => void
}

function cellToCsv(node: ReactNode): CsvCell {
  return typeof node === 'string' || typeof node === 'number' ? node : ''
}

export default function ReportTable<T>({
  title,
  subtitle,
  action,
  columns,
  rows,
  rowKey,
  csvName,
  emptyText = 'Nu există înregistrări pentru filtrele selectate.',
  maxHeight = 480,
  onRowClick,
}: ReportTableProps<T>) {
  const handleExport = () => {
    downloadCsv(
      `${csvName}.csv`,
      columns.map((column) => column.label),
      rows.map((row) =>
        columns.map((column) => (column.csv ? column.csv(row) : cellToCsv(column.render(row))))
      )
    )
  }

  return (
    <Card sx={{ p: 2.5 }}>
      <Stack
        direction="row"
        spacing={1}
        sx={{ justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontWeight: 600, fontSize: '1rem', color: '#0d1f17' }}>
            {title}
          </Typography>
          {subtitle && (
            <Typography sx={{ fontSize: '0.78rem', color: 'text.secondary' }}>
              {subtitle}
            </Typography>
          )}
        </Box>
        <Stack className="no-print" direction="row" spacing={1} sx={{ flexShrink: 0 }}>
          {action}
          <Button
            size="small"
            variant="outlined"
            startIcon={<DownloadOutlined />}
            onClick={handleExport}
            disabled={rows.length === 0}
            aria-label="Export CSV"
            // pe telefon: compact și pe un singur rând, ca să nu crească lângă titlu
            sx={{
              flexShrink: 0,
              whiteSpace: 'nowrap',
              minWidth: 0,
              px: { xs: 1, sm: 1.25 },
              '& .MuiButton-startIcon': { mr: { xs: 0.5, sm: 1 } },
            }}
          >
            <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
              Export&nbsp;
            </Box>
            CSV
          </Button>
        </Stack>
      </Stack>
      {/* pe telefon și tabletă rândurile sunt carduri, fără scroll intern */}
      <Box
        className="report-table-scroll"
        sx={{ overflow: { md: 'auto' }, maxHeight: { md: maxHeight } }}
      >
        <ResponsiveTable
          size="small"
          stickyHeader
          cardsBelow="md"
          // pe telefon cardul raportului are deja margini: rândurile nu mai adaugă altele
          sx={(theme) => ({
            // pe desktop, celule mai strânse: rapoartele au multe coloane
            '& .MuiTableCell-root': { px: { md: 1 } },
            [cardsMedia(theme, 'sm')]: { '& tbody tr, & thead tr': { px: 0 } },
          })}
        >
          <TableHead>
            <TableRow>
              {columns.map((column) => (
                <TableCell
                  key={column.key}
                  align={column.align}
                  // antetul trece pe două rânduri, ca să nu lățească coloanele cu numere
                  sx={{
                    fontWeight: 700,
                    bgcolor: '#ffffff',
                    verticalAlign: 'bottom',
                    lineHeight: 1.3,
                  }}
                >
                  {column.label}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columns.length}>
                  <Typography
                    sx={{
                      color: 'text.secondary',
                      fontSize: '0.85rem',
                      textAlign: 'center',
                      py: 3,
                    }}
                  >
                    {emptyText}
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow
                  key={rowKey(row)}
                  hover
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  sx={{ cursor: onRowClick ? 'pointer' : 'default' }}
                >
                  {columns.map((column) => (
                    <TableCell
                      key={column.key}
                      align={column.align}
                      sx={{
                        // numerele rămân pe un rând; textul (nume, note) trece pe rândul următor
                        whiteSpace: column.align === 'right' ? { md: 'nowrap' } : 'normal',
                        fontVariantNumeric: column.align === 'right' ? 'tabular-nums' : undefined,
                      }}
                    >
                      {column.render(row)}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </ResponsiveTable>
      </Box>
    </Card>
  )
}
