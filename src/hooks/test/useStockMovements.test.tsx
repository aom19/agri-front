import { beforeEach, describe, expect, it, vi } from 'vitest'
import { stockMovementsApi, type StockMovement } from '../../api/stockMovement.api'
import {
  expectQueryData,
  expectQueryDisabled,
  invalidatedKeys,
  runMutation,
  setAuth,
} from '../../test/utils'
import {
  STOCK_MOVEMENTS_KEY,
  useCreateStockBatch,
  useCreateStockMovement,
  useResourceHistory,
  useReverseStockMovement,
  useStockFilterOptions,
  useStockMovementSummary,
  useStockMovements,
} from '../useStockMovements'

vi.mock('../../api/stockMovement.api')

const movement = { id: 1, quantity_delta: 5 } as StockMovement

describe('useStockMovements', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setAuth()
  })

  it('încarcă mișcările după filtru și respectă flag-ul enabled', async () => {
    vi.mocked(stockMovementsApi.list).mockResolvedValue([movement])
    await expectQueryData(() => useStockMovements({ resource_id: 1 }), [movement])
    expect(stockMovementsApi.list).toHaveBeenCalledWith({ resource_id: 1 })
    expectQueryDisabled(() => useStockMovements({}, false))
    setAuth(null)
    expectQueryDisabled(() => useStockMovements({}))
  })

  it('crearea unei mișcări invalidează mișcările, stocurile și rapoartele', async () => {
    vi.mocked(stockMovementsApi.create).mockResolvedValue(movement)
    const payload = { resource_id: 1, reason: 'purchase' as const, quantity: 5, unit_price: 25 }
    const { invalidate } = await runMutation(() => useCreateStockMovement(), payload)
    expect(stockMovementsApi.create).toHaveBeenCalledWith(payload)
    expect(invalidatedKeys(invalidate)).toEqual([STOCK_MOVEMENTS_KEY, ['resources'], ['reports']])
  })

  it('anularea invalidează mișcările, stocurile și rapoartele', async () => {
    vi.mocked(stockMovementsApi.reverse).mockResolvedValue(movement)
    const { invalidate } = await runMutation(() => useReverseStockMovement(), {
      id: 7,
      notes: 'greșit',
    })
    expect(stockMovementsApi.reverse).toHaveBeenCalledWith(7, 'greșit')
    expect(invalidatedKeys(invalidate)).toEqual([STOCK_MOVEMENTS_KEY, ['resources'], ['reports']])
  })

  // T51–T53: totalurile, opțiunile filtrelor, istoricul resursei și documentul cu mai multe produse
  it('totalurile, opțiunile și istoricul se cer cu filtrele date', async () => {
    const summary = { count: 2, units: ['L'] } as never
    vi.mocked(stockMovementsApi.summary).mockResolvedValue(summary)
    await expectQueryData(() => useStockMovementSummary({ reason: 'purchase' }), summary)
    expect(stockMovementsApi.summary).toHaveBeenCalledWith({ reason: 'purchase' })

    const options = { counterparties: ['Petrom'], actors: [] }
    vi.mocked(stockMovementsApi.filterOptions).mockResolvedValue(options)
    await expectQueryData(() => useStockFilterOptions('sale'), options)
    expect(stockMovementsApi.filterOptions).toHaveBeenCalledWith('sale')

    const history = { points: [], truncated: false }
    vi.mocked(stockMovementsApi.history).mockResolvedValue(history)
    await expectQueryData(() => useResourceHistory(4, '2026-03-01'), history)
    expect(stockMovementsApi.history).toHaveBeenCalledWith(4, '2026-03-01', undefined)
    expectQueryDisabled(() => useResourceHistory(0))
  })

  it('documentul cu mai multe produse invalidează mișcările, stocurile și rapoartele', async () => {
    vi.mocked(stockMovementsApi.createBatch).mockResolvedValue([movement])
    const payload = {
      reason: 'purchase' as const,
      counterparty: 'Petrom',
      document_number: 'FA-1',
      lines: [{ resource_id: 1, quantity: 5, unit_price: 25 }],
    }
    const { invalidate } = await runMutation(() => useCreateStockBatch(), payload)
    expect(stockMovementsApi.createBatch).toHaveBeenCalledWith(payload)
    expect(invalidatedKeys(invalidate)).toEqual([STOCK_MOVEMENTS_KEY, ['resources'], ['reports']])
  })
})
