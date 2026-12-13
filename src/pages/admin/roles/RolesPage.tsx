import { useMemo, useState } from 'react'
import { SearchOutlined } from '@mui/icons-material'
import { Box, CircularProgress, InputAdornment, TextField } from '@mui/material'
import { useDeleteRole, useRoles } from '../../../hooks/useRoles'
import { type Role } from '../../../api/roles.api'
import { RoleFormDialog, RolePermissionsDialog, RolesPageHeader, RolesTable } from './components'
import { ModalConfirmAction } from '../../../components'
import { useHasPermission } from '../../../hooks/usePermissions'
import { useNotificationStore } from '../../../store/notification.store'
import { getApiErrorMessage } from '../../../utils/getApiErrorMessage'

// Adminul creează, editează și șterge roluri (T148); rolul de administrator nu se modifică, iar
// rolurile de bază nu se șterg.
export default function RolesPage() {
  const [search, setSearch] = useState('')
  const [selectedRole, setSelectedRole] = useState<Role | null>(null)

  // undefined = formularul e închis, null = rol nou
  const [editedRole, setEditedRole] = useState<Role | null | undefined>(undefined)
  const [roleToDelete, setRoleToDelete] = useState<Role | null>(null)

  const show = useNotificationStore((state) => state.show)
  const canWrite = useHasPermission('roles:write')
  const { data: roles, isPending } = useRoles()
  const deleteRole = useDeleteRole()

  const confirmDelete = () => {
    if (!roleToDelete) return
    deleteRole.mutate(roleToDelete.id, {
      onSuccess: () => show('Rolul a fost șters.', 'success'),
      onError: (error) => show(getApiErrorMessage(error, 'Nu am putut șterge rolul.'), 'error'),
      onSettled: () => setRoleToDelete(null),
    })
  }

  const filteredRoles = useMemo(() => {
    const value = search.trim().toLowerCase()
    return [...(roles ?? [])]
      .filter((role) => {
        if (!value) return true
        return (
          role.name.toLowerCase().includes(value) || role.description?.toLowerCase().includes(value)
        )
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'ro'))
  }, [roles, search])

  return (
    <Box sx={{ p: { xs: 2, md: 4 } }}>
      <RolesPageHeader canWrite={canWrite} onCreate={() => setEditedRole(null)} />

      <Box sx={{ mb: 2 }}>
        <TextField
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          label="Caută rol"
          placeholder="după nume sau descriere"
          fullWidth
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchOutlined sx={{ fontSize: 18, color: 'text.secondary' }} />
                </InputAdornment>
              ),
            },
          }}
        />
      </Box>

      {isPending ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress size={28} />
        </Box>
      ) : (
        <RolesTable
          roles={filteredRoles}
          isLoading={isPending}
          canWrite={canWrite}
          onView={setSelectedRole}
          onEdit={setEditedRole}
          onDelete={setRoleToDelete}
          onResetSearch={search.trim() ? () => setSearch('') : undefined}
        />
      )}

      <RolePermissionsDialog role={selectedRole} onClose={() => setSelectedRole(null)} />
      {editedRole !== undefined && (
        <RoleFormDialog role={editedRole} onClose={() => setEditedRole(undefined)} />
      )}
      <ModalConfirmAction
        open={roleToDelete !== null}
        title="Șterge rolul"
        description={`Rolul „${roleToDelete?.name ?? ''}” va fi șters definitiv. Niciun cont nu îl folosește.`}
        confirmText="Șterge"
        loading={deleteRole.isPending}
        onClose={() => setRoleToDelete(null)}
        onConfirm={confirmDelete}
      />
    </Box>
  )
}
