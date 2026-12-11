import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { FieldOperation } from '../../../../api/fieldOperation.api'
import { renderWithProviders } from '../../../../test/utils'
import FieldOperationsTable from '../FieldOperationsTable'

const operation = (id: number, field_name: string, status: FieldOperation['status']) =>
  ({
    id,
    status,
    field_name,
    operation_type: 'plowing',
    operation_type_name: 'Arat',
    planned_start_at: '2026-12-10T07:00:00Z',
    area_planned_ha: 5,
    support_crews: [],
    conflicts: [],
  }) as unknown as FieldOperation

const items = [
  operation(1, 'Lot planificat', 'planned'),
  operation(2, 'Lot anulat', 'canceled'),
  operation(3, 'Lot în lucru', 'in_progress'),
  operation(4, 'Lot finalizat', 'completed'),
]

const menuFor = async (field: string) => {
  await userEvent.click(
    screen.getByRole('button', { name: `Acțiuni pentru lucrarea de pe ${field}` })
  )
  const names = within(screen.getByRole('menu'))
    .getAllByRole('menuitem')
    .map((i) => i.textContent)
  await userEvent.keyboard('{Escape}')
  return names
}

// T98: o lucrare pornită sau finalizată are ore, consum din stoc și cost în rapoarte; nu se șterge
describe('FieldOperationsTable, meniul de acțiuni', () => {
  it('„Șterge” apare doar la lucrările neîncepute', async () => {
    const onDelete = vi.fn()
    renderWithProviders(
      <FieldOperationsTable
        items={items}
        isLoading={false}
        canWrite
        canDelete
        onView={vi.fn()}
        onEdit={vi.fn()}
        onDelete={onDelete}
        status=""
        onStatusChange={vi.fn()}
        sort=""
        onSortChange={vi.fn()}
      />
    )

    expect(await menuFor('Lot planificat')).toEqual(['Vezi detalii', 'Editează', 'Șterge'])
    expect(await menuFor('Lot anulat')).toEqual(['Vezi detalii', 'Editează', 'Șterge'])
    expect(await menuFor('Lot în lucru')).toEqual(['Vezi detalii', 'Editează'])
    expect(await menuFor('Lot finalizat')).toEqual(['Vezi detalii', 'Editează'])

    await userEvent.click(
      screen.getByRole('button', { name: 'Acțiuni pentru lucrarea de pe Lot anulat' })
    )
    await userEvent.click(screen.getByRole('menuitem', { name: 'Șterge' }))
    expect(onDelete).toHaveBeenCalledWith(items[1])
  })
})
