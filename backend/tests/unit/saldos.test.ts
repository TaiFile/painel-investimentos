import { describe, expect, test } from 'vitest'
import { calcularSaldos, type LinhaOperacao } from '../../src/features/carteira/saldos.ts'

const op = (tipo: 'compra' | 'venda', quantidade: number, centavos: number, data = '2026-01-05'): LinhaOperacao =>
  ({ data, ticker: 'TEST3', tipo, quantidade, centavos })

describe('calcularSaldos', () => {
  test('soma compras no custo', () => {
    const { saldos } = calcularSaldos([op('compra', 10, 10_000), op('compra', 10, 20_000)])
    expect(saldos.get('TEST3')).toEqual({ quantidade: 20, custo: 30_000 })
  })
  test('venda parcial mantém o preço médio e apura o lucro', () => {
    const { saldos, lucroRealizado } = calcularSaldos([op('compra', 20, 30_000), op('venda', 5, 9_000)])
    expect(saldos.get('TEST3')).toEqual({ quantidade: 15, custo: 22_500 })
    expect(lucroRealizado).toBe(1_500)
  })
  test('vender tudo zera o custo, e uma compra nova começa do zero', () => {
    const { saldos, lucroRealizado } = calcularSaldos([op('compra', 3, 1_000), op('venda', 3, 900), op('compra', 1, 500)])
    expect(saldos.get('TEST3')).toEqual({ quantidade: 1, custo: 500 })
    expect(lucroRealizado).toBeCloseTo(-100)
  })
  test('frações não deixam resto', () => {
    const { saldos } = calcularSaldos([op('compra', 0.1, 100), op('compra', 0.2, 200), op('venda', 0.3, 300)])
    expect(saldos.get('TEST3')!.quantidade).toBe(0)
  })
  test('recusa vender mais do que havia na data', () => {
    expect(() => calcularSaldos([op('compra', 5, 500), op('venda', 6, 600)])).toThrow(/Venda de 6 TEST3.*só havia 5/)
  })
  test('carteira vazia', () => {
    expect(calcularSaldos([])).toEqual({ saldos: new Map(), lucroRealizado: 0 })
  })
})
