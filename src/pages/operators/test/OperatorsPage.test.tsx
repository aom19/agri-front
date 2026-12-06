import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { operatorApi, type Operator } from '../../../api/operator.api'
import { permissionsApi, type Permission } from '../../../api/permissions.api'
import { settingsApi } from '../../../api/settings.api'
import { useNotificationStore } from '../../../store/notification.store'
import { renderWithProviders, setAuth } from '../../../test/utils'
import OperatorsPage from '../OperatorsPage'

vi.mock('../../../api/operator.api')
vi.mock('../../../api/permissions.api')
vi.mock('../../../api/settings.api')

const operator = (id: number, name: string, extra: Partial<Operator>): Operator => ({
  id,
  first_name: name,
  last_name: '',
  name,
  phone: '',
  email: '',
  notes: '',
  status: 'active',
  can_log_in: false,
  must_change_password: false,
  ...extra,
})

const gheorghe = operator(7, 'Gheorghe Lungu', { phone: '+40 744 555 666' })
const ion = operator(8, 'Ion Operator', { phone: '0700 000 011', can_log_in: true })
const petru = operator(9, 'Petru Telefon', {
  phone: '0700 000 014',
  can_log_in: true,
  must_change_password: true,
})

// T68: managerul pune parola provizorie cu care operatorul fără e-mail intră cu telefonul.
describe('OperatorsPage – acces cu telefonul', { timeout: 20000 }, () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    vi.mocked(permissionsApi.getMyPermissions).mockResolvedValue([
      { id: 1, name: 'operators:read', description: '' },
      { id: 2, name: 'operators:write', description: '' },
    ] as Permission[])
    vi.mocked(settingsApi.get).mockResolvedValue({ work_hours_per_day: 8 } as never)
    vi.mocked(operatorApi.getOperatorsPage).mockResolvedValue({
      items: [gheorghe, ion, petru],
      total: 3,
      page: 1,
      page_size: 25,
    })
  })

  it('arată cine are acces și pune o parolă provizorie generată', async () => {
    vi.mocked(operatorApi.setPassword).mockResolvedValue({
      ...gheorghe,
      can_log_in: true,
      must_change_password: true,
    })
    renderWithProviders(<OperatorsPage />)

    const row = (await screen.findByText('Gheorghe Lungu')).closest('tr')!
    expect(within(row).getByText('Fără acces')).toBeInTheDocument()
    expect(
      within(screen.getByText('Ion Operator').closest('tr')!).getByText('Are acces')
    ).toBeInTheDocument()
    expect(
      within(screen.getByText('Petru Telefon').closest('tr')!).getByText('Parolă provizorie')
    ).toBeInTheDocument()

    await userEvent.click(within(row).getByRole('button', { name: 'Parolă provizorie' }))
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('+40 744 555 666')
    const field = within(dialog).getByLabelText('Parolă provizorie') as HTMLInputElement
    // ușor de dictat: „Kmrt-4826”
    expect(field.value).toMatch(/^[A-Z][a-z]{3}-[2-9]{4}$/)

    await userEvent.click(within(dialog).getByRole('button', { name: 'Setează parola' }))
    await waitFor(() => expect(operatorApi.setPassword).toHaveBeenCalledWith(7, field.value))
    await waitFor(() =>
      expect(useNotificationStore.getState().message).toContain('intră cu +40 744 555 666')
    )
  })

  it('un operator nou primește parola doar dacă are telefon', async () => {
    vi.mocked(operatorApi.createOperator).mockResolvedValue(
      operator(10, 'Andrei Bivol', { phone: '0744 111 222', can_log_in: true })
    )
    renderWithProviders(<OperatorsPage />)

    await userEvent.click(await screen.findByRole('button', { name: /Operator nou|Adaugă/ }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText(/Prenume/), 'Andrei')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Generează o parolă' }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Creează' }))
    expect(
      await within(dialog).findByText('Operatorul intră cu telefonul: completează întâi telefonul.')
    ).toBeInTheDocument()
    expect(operatorApi.createOperator).not.toHaveBeenCalled()

    await userEvent.type(within(dialog).getByLabelText('Telefon'), '0744 111 222')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Creează' }))
    await waitFor(() =>
      expect(vi.mocked(operatorApi.createOperator).mock.calls[0]?.[0]).toEqual(
        expect.objectContaining({
          first_name: 'Andrei',
          phone: '0744 111 222',
          password: expect.stringMatching(/^[A-Z][a-z]{3}-[2-9]{4}$/),
        })
      )
    )
  })
})
