import { useState } from 'react'
import { SearchOutlined } from '@mui/icons-material'
import { Box, CircularProgress, InputAdornment, TextField } from '@mui/material'
import ModalConfirmAction from '../../../components/ModalConfirmAction'
import { useHasPermission } from '../../../hooks/usePermissions'
import { useProfile } from '../../../hooks/useProfile'
import { useRoles } from '../../../hooks/useRoles'
import {
  useCreateUser,
  useDisableUsers,
  useEnableUsers,
  useUpdateUser,
  USERS_KEY,
} from '../../../hooks/useUsers'
import { authApi } from '../../../api/auth.api'
import { useNotificationStore } from '../../../store/notification.store'
import { getApiErrorMessage } from '../../../utils/getApiErrorMessage'
import type { User } from '../../../api/users.api'
import { UserFormModal, UsersPageHeader, UsersTable } from './components'
import { usePagedQuery } from '../../../hooks/usePagedQuery'
import { usePagination } from '../../../hooks/usePagination'
import { useDebouncedValue } from '../../../hooks/useDebouncedValue'
import TablePaginationBar from '../../../components/TablePaginationBar'
import { usersApi } from '../../../api/users.api'

type FormMode = 'create' | 'edit' | 'view'

type UserFormState = {
  email: string
  roleId: number | ''
  emailConfirmed: boolean
}

const initialFormState: UserFormState = {
  email: '',
  roleId: '',
  emailConfirmed: true,
}

export default function UsersPage() {
  const [search, setSearch] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [formMode, setFormMode] = useState<FormMode>('create')
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [formState, setFormState] = useState<UserFormState>(initialFormState)
  const [disableOpen, setDisableOpen] = useState(false)
  const [userToDisable, setUserToDisable] = useState<User | null>(null)
  const [enableOpen, setEnableOpen] = useState(false)
  const [userToEnable, setUserToEnable] = useState<User | null>(null)
  const [sendingResetForUserId, setSendingResetForUserId] = useState<number | null>(null)

  const show = useNotificationStore((s) => s.show)
  const canWrite = useHasPermission('users:write')
  const { data: profile } = useProfile()

  // căutarea și paginarea se fac în API; la o căutare nouă tabelul revine la prima pagină
  const debouncedSearch = useDebouncedValue(search.trim(), 300)
  const pagination = usePagination(debouncedSearch)
  const {
    data: usersPage,
    isPending,
    isPlaceholderData,
  } = usePagedQuery(USERS_KEY, usersApi.getPage, {
    q: debouncedSearch,
    ...pagination.params,
  })
  const { data: roles } = useRoles()
  const createUser = useCreateUser()
  const updateUser = useUpdateUser()
  const disableUser = useDisableUsers()
  const enableUser = useEnableUsers()

  const submitting = createUser.isPending || updateUser.isPending
  const disabling = disableUser.isPending
  const enabling = enableUser.isPending

  const filteredUsers = usersPage?.items ?? []
  // și cât se încarcă lista nouă, ca mesajul de listă goală să nu se schimbe între timp
  const searching = Boolean(debouncedSearch) || isPlaceholderData

  const openCreateDialog = () => {
    setSelectedUser(null)
    setFormMode('create')
    setFormState(initialFormState)
    setFormOpen(true)
  }

  const openEditDialog = (user: User) => {
    setSelectedUser(user)
    setFormMode('edit')
    setFormState({
      email: user.email,
      roleId: user.role_id,
      emailConfirmed: user.email_confirmed,
    })
    setFormOpen(true)
  }

  const openViewDialog = (user: User) => {
    setSelectedUser(user)
    setFormMode('view')
    setFormState({
      email: user.email,
      roleId: user.role_id,
      emailConfirmed: user.email_confirmed,
    })
    setFormOpen(true)
  }

  const closeFormDialog = () => {
    if (submitting) return
    setFormOpen(false)
  }

  const openDisableDialog = (user: User) => {
    setUserToDisable(user)
    setDisableOpen(true)
  }

  const closeDisableDialog = () => {
    if (disabling) return
    setDisableOpen(false)
    setUserToDisable(null)
  }

  const openEnableDialog = (user: User) => {
    setUserToEnable(user)
    setEnableOpen(true)
  }

  const closeEnableDialog = () => {
    if (enabling) return
    setEnableOpen(false)
    setUserToEnable(null)
  }

  const handleSubmit = async () => {
    if (!formState.email.trim()) {
      show('Emailul este obligatoriu.', 'warning')
      return
    }
    if (!formState.roleId) {
      show('Rolul este obligatoriu.', 'warning')
      return
    }

    try {
      if (formMode === 'create') {
        const createdUser = await createUser.mutateAsync({
          email: formState.email.trim(),
          role_id: Number(formState.roleId),
          email_confirmed: formState.emailConfirmed,
        })
        show('Utilizatorul a fost creat.', 'success')

        try {
          await authApi.forgotPassword({ email: createdUser.email })
          show('Emailul de setare/resetare parolă a fost trimis.', 'info')
        } catch (emailError) {
          show(
            getApiErrorMessage(
              emailError,
              'Utilizatorul a fost creat, dar nu am putut trimite emailul de resetare.'
            ),
            'warning'
          )
        }
      } else if (formMode === 'edit' && selectedUser) {
        await updateUser.mutateAsync({
          id: String(selectedUser.id),
          payload: {
            email: formState.email.trim(),
            role_id: Number(formState.roleId),
            email_confirmed: formState.emailConfirmed,
          },
        })
        show('Utilizatorul a fost actualizat.', 'success')
      }

      setFormOpen(false)
    } catch (error) {
      show(getApiErrorMessage(error, 'Nu am putut salva utilizatorul.'), 'error')
    }
  }

  const handleSendResetEmail = async (user: User) => {
    setSendingResetForUserId(user.id)
    try {
      await authApi.forgotPassword({ email: user.email })
      show('Emailul de resetare parolă a fost trimis.', 'success')
    } catch (error) {
      show(getApiErrorMessage(error, 'Nu am putut trimite emailul de resetare.'), 'error')
    } finally {
      setSendingResetForUserId(null)
    }
  }

  const handleDisableConfirm = async () => {
    if (!userToDisable) return

    try {
      await disableUser.mutateAsync(String(userToDisable.id))
      show('Utilizatorul a fost dezactivat.', 'success')
      closeDisableDialog()
    } catch (error) {
      show(getApiErrorMessage(error, 'Nu am putut dezactiva utilizatorul.'), 'error')
    }
  }

  const handleEnableConfirm = async () => {
    if (!userToEnable) return

    try {
      await enableUser.mutateAsync(String(userToEnable.id))
      show('Utilizatorul a fost reactivat.', 'success')
      closeEnableDialog()
    } catch (error) {
      show(getApiErrorMessage(error, 'Nu am putut reactiva utilizatorul.'), 'error')
    }
  }

  return (
    <Box sx={{ p: { xs: 2, md: 4 } }}>
      <UsersPageHeader onCreate={openCreateDialog} canWrite={canWrite} />

      <Box sx={{ mb: 2 }}>
        <TextField
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          label="Caută utilizator"
          placeholder="după email sau rol"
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
        <UsersTable
          onResetSearch={searching ? () => setSearch('') : undefined}
          users={filteredUsers}
          isLoading={isPending}
          footer={<TablePaginationBar pagination={pagination} total={usersPage?.total} />}
          canWrite={canWrite}
          canDisable={canWrite}
          canEnable={canWrite}
          ownUserId={profile?.user_id}
          sendingResetForUserId={sendingResetForUserId}
          onView={openViewDialog}
          onResetEmail={handleSendResetEmail}
          onEdit={openEditDialog}
          onDisable={openDisableDialog}
          onEnable={openEnableDialog}
        />
      )}

      <UserFormModal
        open={formOpen}
        mode={formMode}
        formState={formState}
        roles={roles}
        submitting={submitting}
        onClose={closeFormDialog}
        onSubmit={handleSubmit}
        onChange={setFormState}
      />

      <ModalConfirmAction
        open={disableOpen}
        title="Dezactivează utilizator"
        description={
          userToDisable ? `Confirmi dezactivarea utilizatorului „${userToDisable.email}”?` : ''
        }
        confirmText="Dezactivează"
        loading={disabling}
        onClose={closeDisableDialog}
        onConfirm={handleDisableConfirm}
      />

      <ModalConfirmAction
        open={enableOpen}
        title="Reactivează utilizator"
        description={
          userToEnable ? `Confirmi reactivarea utilizatorului „${userToEnable.email}”?` : ''
        }
        confirmText="Reactivează"
        loading={enabling}
        onClose={closeEnableDialog}
        onConfirm={handleEnableConfirm}
      />
    </Box>
  )
}
