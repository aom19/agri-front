import { describe, expect, it } from 'vitest'
import type { StockHistory, StockMovement } from '../../api/stockMovement.api'
import { documentGroups } from '../../pages/purchases/documentGroups'
import { historySeries } from '../stockHistory'
import {
  averageEffect,
  formatPercent,
  lastPriceTrend,
  marginPercent,
  movementReasonLabel,
  previewDocumentLines,
  stockStatus,
} from '../stockMovements'

describe('stocuri – T51–T53', () => {
  it('starea stocului: epuizat, sub minim (inclusiv la prag) sau OK; fără prag nu e sub minim', () => {
    expect(stockStatus({ quantity: 0, minimum_quantity: 0 })).toBe('out')
    expect(stockStatus({ quantity: 5, minimum_quantity: 5 })).toBe('low')
    expect(stockStatus({ quantity: 6, minimum_quantity: 5 })).toBe('ok')
    expect(stockStatus({ quantity: 1, minimum_quantity: 0 })).toBe('ok')
  })

  it('ultimul preț de achiziție față de prețul mediu', () => {
    expect(lastPriceTrend({ last_purchase_price: 7.4, price_per_unit: 7.2 })).toBe(1)
    expect(lastPriceTrend({ last_purchase_price: 7, price_per_unit: 7.2 })).toBe(-1)
    expect(lastPriceTrend({ last_purchase_price: 7.201, price_per_unit: 7.2 })).toBe(0)
    expect(lastPriceTrend({ last_purchase_price: null, price_per_unit: 7.2 })).toBe(0)
  })

  it('efectul achiziției asupra prețului mediu, marja în procente și eticheta anulării', () => {
    expect(averageEffect({ previous_average_price: 7.2, resulting_average_price: 7.4 })).toBe(
      '7,20 → 7,40'
    )
    expect(averageEffect({ previous_average_price: null, resulting_average_price: 25 })).toBe(
      '– → 25,00'
    )
    expect(averageEffect({ resulting_average_price: null })).toBeNull()
    expect(marginPercent(500, 3100)).toBe(16.1)
    expect(marginPercent(null, 3100)).toBeNull()
    expect(formatPercent(14.8)).toBe('14,8%')
    expect(
      movementReasonLabel({ reason: 'purchase', reason_label: 'Achiziție', reversal_of_id: 3 })
    ).toBe('Anulare achiziție')
  })

  it('previzualizarea unei facturi: aceeași resursă pe două linii pornește de la linia anterioară', () => {
    const resources = new Map([
      [1, { quantity: 1000, price_per_unit: 25 }],
      [2, { quantity: 10, price_per_unit: 8 }],
    ])
    const [first, second, third] = previewDocumentLines(
      'purchase',
      [
        { resourceId: 1, quantity: 500, price: 28 },
        { resourceId: 2, quantity: 10, price: null },
        { resourceId: 1, quantity: 500, price: 30 },
      ],
      resources
    )
    expect(first).toMatchObject({ total: 14000, afterQuantity: 1500, newAverage: 26 })
    expect(second).toMatchObject({ total: null, afterQuantity: 20, newAverage: null })
    // (1500 × 26 + 500 × 30) / 2000 = 27
    expect(third).toMatchObject({ afterQuantity: 2000, newAverage: 27 })

    const sale = previewDocumentLines(
      'sale',
      [
        { resourceId: 2, quantity: 6, price: 10 },
        { resourceId: 2, quantity: 5, price: 10 },
        { resourceId: null, quantity: 5, price: 10 },
      ],
      resources
    )
    expect(sale[0]).toMatchObject({ total: 60, cost: 48, margin: 12, insufficient: false })
    expect(sale[1]).toMatchObject({ afterQuantity: -1, insufficient: true })
    expect(sale[2]).toMatchObject({ total: null, insufficient: false })
  })

  it('liniile aceluiași document stau împreună, cu totalul lor', () => {
    const row = (id: number, doc: string, total: number) =>
      ({
        id,
        document_number: doc,
        counterparty: 'Petrom',
        operation_date: '2026-03-02',
        document_total: total,
      }) as StockMovement
    const groups = documentGroups([
      row(3, 'FA-1', 100),
      row(2, 'FA-1', 50.5),
      row(1, '', 10),
      row(0, '', 5),
    ])
    expect(groups.map((g) => g.items.length)).toEqual([2, 1, 1])
    expect(groups[0].total).toBe(150.5)
    expect(new Set(groups.map((g) => g.key)).size).toBe(3)
  })

  it('graficele: starea de la început, mișcările în ordinea datei și starea de azi', () => {
    const history: StockHistory = {
      opening: {
        at: '',
        operation_date: '2026-02-20',
        reason: 'purchase',
        quantity_delta: 1000,
        quantity: 1000,
        average_price: 25,
      },
      points: [
        {
          at: '2026-03-12T10:00:00Z',
          operation_date: '2026-03-12',
          reason: 'consumption',
          quantity_delta: -300,
          quantity: 1200,
          average_price: 26,
        },
        {
          at: '2026-03-10T10:00:00Z',
          operation_date: '2026-03-10',
          reason: 'purchase',
          quantity_delta: 500,
          quantity: 1500,
          average_price: 26,
          purchase_price: 28,
        },
      ],
      truncated: false,
    }
    expect(historySeries(history, '2026-03-01', '2026-03-31', '2026-12-05')).toEqual([
      { day: '2026-03-01', quantity: 1000, average: 25, purchase: null },
      { day: '2026-03-10', quantity: 1500, average: 26, purchase: 28 },
      { day: '2026-03-12', quantity: 1200, average: 26, purchase: null },
      { day: '2026-03-31', quantity: 1200, average: 26, purchase: null },
    ])
    expect(historySeries({ points: [], truncated: false }, '', '', '2026-12-05')).toEqual([])
  })
})
