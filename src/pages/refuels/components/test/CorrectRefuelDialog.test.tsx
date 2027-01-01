import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { refuelsApi, type Refuel } from '../../../../api/refuels.api'
import { machineApi, type Machine } from '../../../../api/machine.api'
import { renderWithProviders, setAuth } from '../../../../test/utils'
import CorrectRefuelDialog from '../CorrectRefuelDialog'

vi.mock('../../../../api/refuels.api')
vi.mock('../../../../api/machine.api')

const refuel = {
  id: 3,
  machine_id: 2,
  machine_name: 'VALTRA',
  resource_id: 5,
  resource_name: 'Motorină',
  unit: 'L',
  liters: 80,
  refueled_at: '2026-12-05T10:00:00Z',
  hour_meter: 1010,
} as Refuel

describe('CorrectRefuelDialog', { timeout: 20000 }, () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
    vi.mocked(machineApi.getAllMachines).mockResolvedValue([
      { id: 2, name: 'VALTRA', operating_hours: 1012 } as Machine,
    ])
    vi.mocked(refuelsApi.correct).mockResolvedValue(refuel)
  })

  it('mută alimentarea la ora corectă și păstrează orele de pe bord (T72)', async () => {
    const onClose = vi.fn()
    renderWithProviders(<CorrectRefuelDialog refuel={refuel} onClose={onClose} />)
    expect(screen.getByLabelText('Ore pe bord (opțional)')).toHaveValue('1010')

    fireEvent.change(screen.getByLabelText('Momentul alimentării'), {
      target: { value: '2026-12-04T06:45' },
    })
    await userEvent.click(screen.getByRole('button', { name: 'Salvează' }))

    await waitFor(() => expect(refuelsApi.correct).toHaveBeenCalled())
    const [id, payload] = vi.mocked(refuelsApi.correct).mock.calls[0]
    expect(id).toBe(3)
    expect(payload.hour_meter).toBe(1010)
    expect(new Date(payload.refueled_at).getTime()).toBe(new Date('2026-12-04T06:45').getTime())
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('fără ore pe bord trimite null', async () => {
    renderWithProviders(<CorrectRefuelDialog refuel={refuel} onClose={vi.fn()} />)
    await userEvent.clear(screen.getByLabelText('Ore pe bord (opțional)'))
    await userEvent.click(screen.getByRole('button', { name: 'Salvează' }))
    await waitFor(() => expect(refuelsApi.correct).toHaveBeenCalled())
    expect(vi.mocked(refuelsApi.correct).mock.calls[0][1].hour_meter).toBeNull()
  })

  it('avertizează când orele sar mult peste cele știute, dar lasă salvarea (T136)', async () => {
    renderWithProviders(<CorrectRefuelDialog refuel={refuel} onClose={vi.fn()} />)
    const hours = screen.getByLabelText('Ore pe bord (opțional)')
    await userEvent.clear(hours)
    await userEvent.type(hours, '10120')
    expect(await screen.findByText(/Cu 9108 h peste cele știute/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Salvează' }))
    await waitFor(() => expect(refuelsApi.correct).toHaveBeenCalled())
  })
})
