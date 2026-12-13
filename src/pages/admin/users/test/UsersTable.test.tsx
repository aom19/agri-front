import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { User } from '../../../../api/users.api'
import { renderWithProviders } from '../../../../test/utils'
import UsersTable from '../components/UsersTable'

const user = (id: number, email: string) =>
  ({ id, email, role: 'Administrator', role_id: 3, email_confirmed: true, disabled: false }) as User

describe('UsersTable – contul propriu (T131)', () => {
  it('nu lasă administratorul să-și dezactiveze contul, dar pe al altuia da', async () => {
    const onDisable = vi.fn()
    renderWithProviders(
      <UsersTable
        users={[user(1, 'ana@x.ro'), user(2, 'vasile@x.ro')]}
        isLoading={false}
        canWrite
        canDisable
        canEnable
        ownUserId={1}
        sendingResetForUserId={null}
        onView={vi.fn()}
        onResetEmail={vi.fn()}
        onEdit={vi.fn()}
        onDisable={onDisable}
        onEnable={vi.fn()}
      />
    )
    const button = (email: string) =>
      within(screen.getByText(email).closest('tr')!).getByRole('button', {
        name: 'Dezactivează utilizator',
      })

    expect(button('ana@x.ro')).toBeDisabled()
    expect(screen.getByLabelText('Nu îți poți dezactiva propriul cont')).toBeInTheDocument()
    await userEvent.click(button('vasile@x.ro'))
    expect(onDisable).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }))
  })
})
