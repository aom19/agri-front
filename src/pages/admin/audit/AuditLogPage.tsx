import {
  Box,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  MenuItem,
  Stack,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { HistoryOutlined } from '@mui/icons-material'
import { useMemo, useState } from 'react'
import { AUDIT_KEY } from '../../../hooks/useAuditLog'
import { auditApi } from '../../../api/audit.api'
import { usePagedQuery } from '../../../hooks/usePagedQuery'
import { useCrops } from '../../../hooks/useCrops'
import { useHasPermission } from '../../../hooks/usePermissions'
import { usePagination } from '../../../hooks/usePagination'
import { useOperationPackages } from '../../../hooks/useOperationPackages'
import { useResources } from '../../../hooks/useResources'
import { useRoles } from '../../../hooks/useRoles'
import TablePaginationBar from '../../../components/TablePaginationBar'
import ResponsiveTable from '../../../components/ResponsiveTable'
import { auditActionLabels, auditEntityOptions, auditEntityTitle } from '../../../utils/auditLabels'
import { auditChanges, auditEntryName, type AuditLookups } from './auditChanges'
import ListEmptyState from '../../../components/ListEmptyState'

function formatTime(value: string) {
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('ro-RO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(d)
}

function actionColor(action: string): 'success' | 'info' | 'error' | 'warning' | 'default' {
  if (action === 'create') return 'success'
  if (action === 'update' || action === 'status_change') return 'info'
  if (action === 'delete') return 'error'
  return 'default'
}

function actorLabel(actorName: string | null | undefined, actorID: number | null) {
  const name = actorName?.trim()
  if (name) return name
  // contul nu mai există; API-ul dă altfel numele sau e-mailul
  if (actorID) return `Utilizator #${actorID}`
  return 'Sistem'
}

export default function AuditLogPage() {
  const [entityFilter, setEntityFilter] = useState('')
  // filtrul și paginarea se fac în API; la un filtru nou tabelul revine la prima pagină
  const pagination = usePagination(entityFilter)
  const {
    data: entriesPage,
    isPending,
    isPlaceholderData,
  } = usePagedQuery(AUDIT_KEY, auditApi.getPage, {
    entity_type: entityFilter || undefined,
    ...pagination.params,
  })
  const entries = entriesPage?.items
  // jurnalul păstrează id-uri; numele și unitățile vin din listele curente
  const { data: resources } = useResources({}, useHasPermission('resources:read'))
  const { data: roles } = useRoles(useHasPermission('roles:read'))
  const { data: packages } = useOperationPackages(useHasPermission('operations:read'))
  const { data: crops } = useCrops(useHasPermission('crops:read'))
  const lookups = useMemo<AuditLookups>(
    () => ({
      resources: new Map(resources?.map((item) => [item.id, item])),
      roles: new Map(roles?.map((item) => [item.id, item.name])),
      packages: new Map(packages?.map((item) => [item.id, item.name])),
      cropUnits: new Map(crops?.map((item) => [item.name, item.yield_unit])),
    }),
    [resources, roles, packages, crops]
  )

  return (
    <Box sx={{ p: { xs: 2, md: 4 } }}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 3 }}>
        <HistoryOutlined color="primary" />
        <Typography sx={{ fontWeight: 800, fontSize: 22 }}>Jurnal de audit</Typography>
      </Stack>

      <Box sx={{ mb: 2 }}>
        <TextField
          select
          size="small"
          label="Tip entitate"
          value={entityFilter}
          onChange={(e) => setEntityFilter(e.target.value)}
          sx={{ minWidth: 200 }}
        >
          <MenuItem value="">Toate</MenuItem>
          {auditEntityOptions.map((t) => (
            <MenuItem key={t.value} value={t.value}>
              {t.label}
            </MenuItem>
          ))}
        </TextField>
      </Box>

      {isPending ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress size={28} />
        </Box>
      ) : (
        <Card
          sx={{
            border: '1px solid',
            borderColor: 'divider',
            boxShadow: '0 12px 32px rgba(13, 31, 23, 0.08)',
            overflow: 'hidden',
          }}
        >
          <CardContent sx={{ p: 0, '&:last-child': { pb: 0 } }}>
            <TableContainer sx={{ maxHeight: { md: 'calc(100vh - 260px)' }, minHeight: 220 }}>
              <ResponsiveTable
                stickyHeader
                size="small"
                cardsBelow="md"
                sx={{ minWidth: { md: 920 } }}
              >
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ bgcolor: 'grey.100', py: 1.5 }}>
                      <Typography sx={{ fontWeight: 800 }}>Data</Typography>
                    </TableCell>
                    <TableCell sx={{ bgcolor: 'grey.100', py: 1.5 }}>
                      <Typography sx={{ fontWeight: 800 }}>Entitate</Typography>
                    </TableCell>
                    <TableCell sx={{ bgcolor: 'grey.100', py: 1.5 }}>
                      <Typography sx={{ fontWeight: 800 }}>Denumire</Typography>
                    </TableCell>
                    <TableCell sx={{ bgcolor: 'grey.100', py: 1.5 }}>
                      <Typography sx={{ fontWeight: 800 }}>Acțiune</Typography>
                    </TableCell>
                    <TableCell sx={{ bgcolor: 'grey.100', py: 1.5 }}>
                      <Typography sx={{ fontWeight: 800 }}>Actor</Typography>
                    </TableCell>
                    <TableCell sx={{ bgcolor: 'grey.100', py: 1.5 }}>
                      <Typography sx={{ fontWeight: 800 }}>Modificări</Typography>
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {(entries ?? []).map((e) => {
                    const changes = auditChanges(e, lookups)
                    const actor = actorLabel(e.actor_name, e.actor_id)
                    const entityName = auditEntryName(e)

                    return (
                      <TableRow
                        key={e.id}
                        hover
                        sx={{
                          '&:nth-of-type(even)': { bgcolor: 'rgba(13, 31, 23, 0.025)' },
                          '& td': { borderColor: 'rgba(13, 31, 23, 0.08)', py: 1.4 },
                        }}
                      >
                        <TableCell sx={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
                          {formatTime(e.created_at)}
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={auditEntityTitle(e.entity_type)}
                            size="small"
                            variant="outlined"
                            sx={{ fontWeight: 700, bgcolor: 'background.paper' }}
                          />
                        </TableCell>
                        <TableCell sx={{ fontWeight: 700, minWidth: { md: 180 } }}>
                          {entityName}
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={auditActionLabels[e.action] ?? e.action}
                            size="small"
                            color={actionColor(e.action)}
                            sx={{ fontWeight: 800 }}
                          />
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={actor}
                            size="small"
                            color={e.actor_id ? 'default' : 'warning'}
                            variant={e.actor_id ? 'outlined' : 'filled'}
                            sx={{ fontWeight: 700 }}
                          />
                        </TableCell>
                        <TableCell sx={{ minWidth: { md: 280 }, maxWidth: { md: 520 } }}>
                          {changes.length > 0 ? (
                            <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
                              {changes.map((change) => (
                                <Box
                                  component="li"
                                  key={change.label}
                                  sx={{ fontSize: '0.82rem', overflowWrap: 'anywhere' }}
                                >
                                  <Box component="span" sx={{ color: 'text.secondary' }}>
                                    {change.label}:
                                  </Box>{' '}
                                  {change.value}
                                </Box>
                              ))}
                            </Box>
                          ) : (
                            '-'
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                  {(entries ?? []).length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6}>
                        <Box sx={{ py: 3, textAlign: 'center', color: 'text.secondary' }}>
                          <ListEmptyState
                            emptyText="Nu există înregistrări de audit."
                            onReset={
                              entityFilter || isPlaceholderData
                                ? () => setEntityFilter('')
                                : undefined
                            }
                          />
                        </Box>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </ResponsiveTable>
            </TableContainer>
            <TablePaginationBar pagination={pagination} total={entriesPage?.total} />
          </CardContent>
        </Card>
      )}
    </Box>
  )
}
