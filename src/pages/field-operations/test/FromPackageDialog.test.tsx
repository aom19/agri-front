import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import dayjs from 'dayjs'
import { fieldOperationsApi } from '../../../api/fieldOperation.api'
import { fieldsApi, type Field } from '../../../api/fields.api'
import { operationPackageApi, type OperationPackage } from '../../../api/operationPackage.api'
import { settingsApi, type FarmSettings } from '../../../api/settings.api'
import { useNotificationStore } from '../../../store/notification.store'
import { renderWithProviders, setAuth } from '../../../test/utils'
import FromPackageDialog from '../components/FromPackageDialog'

vi.mock('../../../api/fieldOperation.api')
vi.mock('../../../api/fields.api')
vi.mock('../../../api/operationPackage.api')
vi.mock('../../../api/settings.api')

const lucerne: OperationPackage = {
  id: 1,
  name: 'Lucernă, o coasă',
  description: '',
  created_at: '',
  updated_at: '',
  steps: [
    { position: 0, template_id: 18, offset_days: 0, template_name: 'Cosit lucernă' },
    { position: 1, template_id: 21, offset_days: 1, template_name: 'Greblat lucernă' },
    { position: 2, template_id: 19, offset_days: 2, template_name: 'Balotat lucernă' },
    { position: 3, template_id: 22, offset_days: 3, template_name: 'Transport baloți' },
  ],
}

const fields = [
  { id: 'f1', name: 'Lucerna Nord', area_ha: 12.5 },
  { id: 'f2', name: 'Arini', area_ha: 30 },
] as Field[]

// T58: o coasă de lucernă se planifică dintr-un singur formular.
describe('FromPackageDialog', { timeout: 20000 }, () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    useNotificationStore.setState({ message: '' } as never)
    vi.mocked(operationPackageApi.getAll).mockResolvedValue([lucerne])
    vi.mocked(fieldsApi.getAll).mockResolvedValue(fields)
    vi.mocked(settingsApi.get).mockResolvedValue({ work_day_start: '07:30' } as FarmSettings)
  })

  it('creează toate lucrările pachetului pe teren, cu datele după zilele din pachet', async () => {
    vi.mocked(fieldOperationsApi.createBatch).mockResolvedValue({ created: 4, operations: [] })
    const onClose = vi.fn()
    const user = userEvent.setup()
    renderWithProviders(<FromPackageDialog defaultPackageId={1} onClose={onClose} />)

    expect(await screen.findByText('4. Transport baloți')).toBeInTheDocument()
    const submit = screen.getByRole('button', { name: 'Planifică 4 lucrări' })
    expect(submit).toBeDisabled()

    await user.click(screen.getByRole('combobox', { name: 'Teren' }))
    await user.click(await screen.findByRole('option', { name: /Lucerna Nord/ }))
    await user.click(submit)

    await waitFor(() => expect(fieldOperationsApi.createBatch).toHaveBeenCalled())
    const payload = vi.mocked(fieldOperationsApi.createBatch).mock.calls[0][0]
    // implicit: mâine, la începutul zilei de lucru din setări
    const start = dayjs().add(1, 'day').hour(7).minute(30).second(0).millisecond(0)
    expect(payload.package_id).toBe(1)
    expect(payload.operations).toEqual(
      lucerne.steps.map((step) => ({
        field_id: 'f1',
        operation_template_id: step.template_id,
        planned_start_at: start.add(step.offset_days, 'day').toISOString(),
        area_planned_ha: 12.5,
        status: 'planned',
      }))
    )
    expect(onClose).toHaveBeenCalled()
    expect(useNotificationStore.getState().message).toBe('Am planificat 4 lucrări pe Lucerna Nord.')
  })

  it('nu planifică un pachet cu un template șters', async () => {
    vi.mocked(operationPackageApi.getAll).mockResolvedValue([
      {
        ...lucerne,
        steps: [{ ...lucerne.steps[0], template_deleted: true }, ...lucerne.steps.slice(1)],
      },
    ])
    const user = userEvent.setup()
    renderWithProviders(<FromPackageDialog defaultPackageId={1} onClose={vi.fn()} />)

    expect(
      await screen.findByText('Template-ul a fost șters; schimbă lucrarea în pachet.')
    ).toBeInTheDocument()
    await user.click(screen.getByRole('combobox', { name: 'Teren' }))
    await user.click(await screen.findByRole('option', { name: /Arini/ }))
    expect(screen.getByRole('button', { name: 'Planifică 4 lucrări' })).toBeDisabled()
  })
})
