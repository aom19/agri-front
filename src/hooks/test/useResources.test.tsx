import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resourceApi, type Resource } from '../../api/resource.api'
import {
  expectQueryData,
  expectQueryDisabled,
  invalidatedKeys,
  runMutation,
  setAuth,
} from '../../test/utils'
import {
  RESOURCES_KEY,
  useCreateResource,
  useDeleteResource,
  useResources,
  useUpdateResource,
} from '../useResources'

vi.mock('../../api/resource.api')

const resource = { id: 1, name: 'Motorină', quantity: 10, minimum_quantity: 2 } as Resource

describe('useResources', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
  })

  it('încarcă resursele, cu stocul lor', async () => {
    vi.mocked(resourceApi.getAllResources).mockResolvedValue([resource])
    await expectQueryData(() => useResources(), [resource])
    setAuth(null)
    expectQueryDisabled(() => useResources())
  })

  it('mutațiile pe resurse invalidează lista; stocul inițial se trimite doar la creare', async () => {
    vi.mocked(resourceApi.createResource).mockResolvedValue(resource)
    vi.mocked(resourceApi.updateResource).mockResolvedValue(resource)
    vi.mocked(resourceApi.deleteResource).mockResolvedValue(undefined)
    const payload = {
      name: 'Motorină',
      category: 'fuel' as const,
      unit: 'L',
      price_per_unit: 7,
      minimum_quantity: 2,
      notes: null,
    }

    for (const run of [
      await runMutation(() => useCreateResource(), { ...payload, quantity: 10 }),
      await runMutation(() => useUpdateResource(), { id: '1', payload }),
      await runMutation(() => useDeleteResource(), '1'),
    ]) {
      expect(invalidatedKeys(run.invalidate)).toEqual([RESOURCES_KEY])
    }
    expect(resourceApi.createResource).toHaveBeenCalledWith({ ...payload, quantity: 10 })
    expect(resourceApi.updateResource).toHaveBeenCalledWith('1', payload)
  })
})
