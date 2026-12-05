import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../../../../test/utils'
import FieldOperationForm from '../FieldOperationForm'
import { initialFieldOperationFormState, type FieldOperationFormState } from '../../formState'
import type { OperationTemplate } from '../../../../api/operation.api'
import type { Machine } from '../../../../api/machine.api'
import type { Implement } from '../../../../api/implement.api'

// T56: „Recoltare grâu” cere o combină și propune 1–2 transporturi (tractor sau camionetă cu remorcă).
const harvestTemplate = {
  id: 3,
  operation_type: 'harvesting',
  name: 'Recoltare grâu',
  description: '',
  unit: 'ha',
  created_at: '',
  updated_at: '',
  machine_types: ['combine'],
  implement_types: ['header'],
  support_crews: [
    {
      role: 'transport',
      machine_types: ['tractor', 'small_truck'],
      implement_types: ['trailer'],
      min_count: 1,
      max_count: 2,
    },
  ],
} as OperationTemplate

const machines = [
  { id: 1, name: 'Combina Claas', type: 'combine' },
  { id: 2, name: 'Tractor MTZ', type: 'tractor' },
  { id: 3, name: 'Dacia Duster', type: 'car' },
] as Machine[]

const implementItems = [
  { id: 10, name: 'Header 9m', type: 'header' },
  { id: 11, name: 'Remorcă 12t', type: 'trailer' },
] as Implement[]

function Harness({ initial }: { initial: FieldOperationFormState }) {
  const [state, setState] = useState(initial)
  return (
    <FieldOperationForm
      mode="create"
      state={state}
      errors={{}}
      fields={[]}
      operationTemplates={[harvestTemplate]}
      machines={machines}
      implementItems={implementItems}
      operators={[]}
      onChange={setState}
    />
  )
}

const optionsOf = async (label: string, container: HTMLElement = document.body) => {
  await userEvent.click(within(container).getByRole('combobox', { name: label }))
  const names = within(screen.getByRole('listbox'))
    .getAllByRole('option')
    .map((o) => o.textContent)
  await userEvent.keyboard('{Escape}')
  return names
}

describe('FieldOperationForm cu template cu echipaje', () => {
  it('aduce rândul de transport propus și filtrează utilajele pe rol', async () => {
    renderWithProviders(
      <Harness initial={{ ...initialFieldOperationFormState, operation_type: 'harvesting' }} />
    )

    await userEvent.click(screen.getByRole('combobox', { name: 'Template (opțional)' }))
    await userEvent.click(screen.getByRole('option', { name: /Recoltare grâu/ }))

    expect(screen.getByLabelText('Echipajul de sprijin 1')).toBeInTheDocument()
    expect(screen.queryByLabelText('Echipajul de sprijin 2')).not.toBeInTheDocument()
    expect(
      screen.getByText('Transport 1–2 (Tractor, Camionetă cu Remorcă)', { exact: false })
    ).toBeInTheDocument()

    // echipajul principal: doar combina; transportul: tractorul și remorca
    expect(await optionsOf('Mașină')).toEqual(['Neatribuit', 'Combina Claas • combine'])
    const crew = screen.getByLabelText('Echipajul de sprijin 1')
    expect(await optionsOf('Utilaj', crew)).toEqual(['Fără utilaj', 'Tractor MTZ • tractor'])
    expect(await optionsOf('Echipament', crew)).toEqual([
      'Fără echipament',
      'Remorcă 12t • trailer',
    ])

    // al doilea transport e propus; al treilea depășește ce cere template-ul
    await userEvent.click(screen.getByRole('button', { name: 'Adaugă echipaj de sprijin' }))
    expect(screen.queryByText(/propune cel mult/)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Adaugă echipaj de sprijin' }))
    expect(screen.getByText(/propune cel mult 2 transport; ai 3/)).toBeInTheDocument()
  }, 20000)
})
