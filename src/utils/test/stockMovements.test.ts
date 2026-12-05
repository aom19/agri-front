import { describe, expect, it } from 'vitest'
import type { StockMovement } from '../../api/stockMovement.api'
import {
  canReverse,
  hasDocumentPrice,
  manualStockMovementReasons,
  reasonDirection,
  reversibleNoun,
  resultingQuantity,
  saleMargin,
  stockMovementReasonMeta,
  todayISO,
  weightedAverage,
} from '../stockMovements'

describe('stockMovements', () => {
  // același calcul ca în API (usecase.weightedAverage)
  it('prețul mediu ponderat', () => {
    expect(weightedAverage(0, 0, 1000, 25)).toBe(25)
    expect(weightedAverage(1000, 25, 500, 28)).toBe(26)
    expect(weightedAverage(150, 26, -50, 28)).toBe(25)
    expect(weightedAverage(100, 20, -100, 20)).toBe(20)
    expect(weightedAverage(10, 1, -5, 100)).toBe(0)
    expect(weightedAverage(1, 1, 2, 1.5)).toBe(1.3333)
  })

  it('direcția și stocul rezultat pe motiv', () => {
    expect(reasonDirection('purchase')).toBe(1)
    expect(reasonDirection('harvest')).toBe(1)
    expect(reasonDirection('sale')).toBe(-1)
    expect(reasonDirection('consumption')).toBe(-1)
    expect(reasonDirection('inventory')).toBe(0)
    expect(resultingQuantity('purchase', 10, 2.5)).toBe(12.5)
    expect(resultingQuantity('sale', 10, 2.5)).toBe(7.5)
    expect(resultingQuantity('inventory', 10, 8)).toBe(8)
  })

  it('doar achiziția și vânzarea au preț în document și se pot anula o dată', () => {
    expect(manualStockMovementReasons.filter(hasDocumentPrice)).toEqual(['purchase', 'sale'])
    expect(manualStockMovementReasons.map((r) => stockMovementReasonMeta[r].label)).toEqual([
      'Achiziție',
      'Vânzare',
      'Consum',
      'Recoltă',
      'Inventar',
    ])
    const purchase = { reason: 'purchase' } as StockMovement
    expect(canReverse(purchase)).toBe(true)
    expect(canReverse({ ...purchase, reversed_by_id: 4 })).toBe(false)
    expect(canReverse({ ...purchase, reversal_of_id: 3 })).toBe(false)
    expect(canReverse({ reason: 'consumption' } as StockMovement)).toBe(false)
    expect(reversibleNoun('purchase')).toBe('achiziția')
    expect(reversibleNoun('sale')).toBe('vânzarea')
  })

  it('marja vânzării și ziua de azi', () => {
    expect(saleMargin({ document_total: 3100, total_cost: 2600 })).toBe(500)
    expect(saleMargin({ document_total: null, total_cost: 2600 })).toBeNull()
    expect(todayISO(new Date(2026, 0, 5))).toBe('2026-01-05')
  })
})
