import { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  FormControlLabel,
  FormHelperText,
  FormLabel,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import type { Permission } from '../../../../api/permissions.api'
import type { DataScope, Role } from '../../../../api/roles.api'
import { useAllPermissions } from '../../../../hooks/usePermissions'
import { useRolePermissions, useSaveRole } from '../../../../hooks/useRoles'
import { useNotificationStore } from '../../../../store/notification.store'
import { getApiErrorMessage } from '../../../../utils/getApiErrorMessage'
import { groupPermissions, permissionsForScope, togglePermission } from '../rolePermissions'

type RoleFormDialogProps = {
  /** Rolul editat; null la creare. */
  role: Role | null
  onClose: () => void
}

/** Crearea și editarea unui rol (T148): numele, ce date vede și permisiunile, pe module. */
export default function RoleFormDialog({ role, onClose }: RoleFormDialogProps) {
  const all = useAllPermissions()
  const current = useRolePermissions(String(role?.id ?? ''), !!role)
  const failed = all.isError || current.isError

  if (!failed && all.data && (!role || (current.data && !current.isFetching))) {
    return (
      <RoleForm
        role={role}
        permissions={all.data}
        initial={current.data?.map((p) => p.name) ?? []}
        onClose={onClose}
      />
    )
  }
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>{role ? `Editează rolul ${role.name}` : 'Rol nou'}</DialogTitle>
      <DialogContent>
        {failed ? (
          <Alert severity="error">Nu am putut încărca permisiunile. Încearcă din nou.</Alert>
        ) : (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress size={28} aria-label="Se încarcă permisiunile" />
          </Box>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} color="inherit">
          Închide
        </Button>
      </DialogActions>
    </Dialog>
  )
}

type RoleFormProps = RoleFormDialogProps & { permissions: Permission[]; initial: string[] }

function RoleForm({ role, permissions, initial, onClose }: RoleFormProps) {
  const fullScreen = useMediaQuery(useTheme().breakpoints.down('sm'))
  const show = useNotificationStore((state) => state.show)
  const save = useSaveRole()
  const [name, setName] = useState(role?.name ?? '')
  const [description, setDescription] = useState(role?.description ?? '')
  const [scope, setScope] = useState<DataScope>(role?.data_scope ?? 'all')
  const [selected, setSelected] = useState<Set<string>>(() => new Set(initial))
  const [submitted, setSubmitted] = useState(false)

  const groups = groupPermissions(permissions)
  const isOperator = role?.code === 'operator'
  const nameError = submitted && !name.trim() ? 'Scrie numele rolului.' : undefined
  const permissionsError =
    submitted && selected.size === 0 ? 'Alege cel puțin o permisiune.' : undefined

  const changeScope = (next: DataScope) => {
    setScope(next)
    setSelected((prev) => permissionsForScope(prev, next, permissions))
  }

  const close = () => {
    if (!save.isPending) onClose()
  }

  const handleSubmit = () => {
    setSubmitted(true)
    if (!name.trim() || selected.size === 0) return
    save.mutate(
      {
        id: role?.id,
        payload: {
          name: name.trim(),
          description: description.trim(),
          data_scope: scope,
          permissions: [...selected],
        },
      },
      {
        onSuccess: () => {
          show(role ? 'Rolul a fost salvat.' : 'Rolul a fost creat.', 'success')
          onClose()
        },
        onError: (error) => show(getApiErrorMessage(error, 'Nu am putut salva rolul.'), 'error'),
      }
    )
  }

  return (
    <Dialog open onClose={close} fullWidth maxWidth="md" fullScreen={fullScreen}>
      <DialogTitle>{role ? `Editează rolul ${role.name}` : 'Rol nou'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2.5} sx={{ mt: 0.5 }}>
          {role?.code === 'viewer' && (
            <Alert severity="warning">
              Orice cont nou primește acest rol la înregistrare. Dă-i doar permisiuni pe care le
              poate avea oricine.
            </Alert>
          )}
          <TextField
            label="Nume"
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            error={Boolean(nameError)}
            helperText={nameError}
            disabled={save.isPending}
            slotProps={{ htmlInput: { maxLength: 60 } }}
            fullWidth
          />
          <TextField
            label="Descriere"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            disabled={save.isPending}
            slotProps={{ htmlInput: { maxLength: 300 } }}
            fullWidth
          />

          <FormControl disabled={save.isPending || isOperator}>
            <FormLabel id="role-data-scope">Ce date vede</FormLabel>
            <RadioGroup
              aria-labelledby="role-data-scope"
              value={scope}
              onChange={(event) => changeScope(event.target.value as DataScope)}
            >
              <FormControlLabel
                value="all"
                control={<Radio />}
                label="Toate – datele întregii ferme, în limita permisiunilor"
              />
              <FormControlLabel
                value="own"
                control={<Radio />}
                label="Doar ale lui – lucrările pe care e pus; apare la Operatori"
              />
            </RadioGroup>
            {isOperator && (
              <FormHelperText sx={{ mx: 0 }}>
                Operatorul vede mereu doar lucrările lui. Pentru acces la toate datele, creează alt
                rol.
              </FormHelperText>
            )}
          </FormControl>

          <Box role="group" aria-labelledby="role-permissions">
            <Typography id="role-permissions" sx={{ fontWeight: 600 }}>
              Permisiuni
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              Ce depinde de altceva se bifează singur: scrierea aduce citirea. Gestionarea
              utilizatorilor și a rolurilor rămâne la administrator.
              {scope === 'own' &&
                ' Permisiunile care arată datele întregii ferme nu se pot da acestui rol.'}
            </Typography>
            {permissionsError && <FormHelperText error>{permissionsError}</FormHelperText>}
            <Stack divider={<Divider />}>
              {groups.map((group) => (
                <Stack
                  key={group.module}
                  role="group"
                  aria-label={group.label}
                  direction={{ xs: 'column', sm: 'row' }}
                  sx={{ py: 0.5, alignItems: { xs: 'flex-start', sm: 'center' } }}
                >
                  <Typography sx={{ width: { sm: 250 }, flexShrink: 0, fontSize: '0.9rem' }}>
                    {group.label}
                  </Typography>
                  <Stack direction="row" sx={{ flexWrap: 'wrap' }}>
                    {group.items.map(({ permission, label }) => (
                      <FormControlLabel
                        key={permission.name}
                        title={permission.description}
                        disabled={save.isPending || (scope === 'own' && !permission.own_scope)}
                        control={
                          <Checkbox
                            size="small"
                            checked={selected.has(permission.name)}
                            onChange={() =>
                              setSelected((prev) =>
                                togglePermission(prev, permission.name, permissions)
                              )
                            }
                          />
                        }
                        label={label}
                      />
                    ))}
                  </Stack>
                </Stack>
              ))}
            </Stack>
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={close} color="inherit" disabled={save.isPending}>
          Anulează
        </Button>
        <Button onClick={handleSubmit} variant="contained" disabled={save.isPending}>
          {role ? 'Salvează' : 'Creează'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
