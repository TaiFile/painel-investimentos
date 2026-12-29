import { describe, expect, test } from 'vitest'
import { acumular, lerMercadoBitcoin, lerSgs, lerYahoo } from '../../src/features/indices/leitores.ts'
import { datasDoPeriodo, mesesAntes, rendimentoNoPeriodo } from '../../src/features/indices/montar-indices.ts'
import { yahoo, yahooVazio } from '../apoio/internet-falsa.ts'

describe('leitores', () => {
  test('Banco Central: converte data e número', () => {
    expect(lerSgs('[{"data":"01/11/2026","valor":"0.36"}]')).toEqual([['2026-11-01', 0.36]])
    expect(() => lerSgs('[]')).toThrow('sem dados')
  })
  test('taxa mensal acumula com juros compostos e vale no fim do mês', () => {
    const p = acumular([['2026-01-01', 1], ['2026-02-01', 1]], 'mes')
    expect(p.map(x => x[0])).toEqual(['2025-12-31', '2026-01-31', '2026-02-28'])
    expect(p[2][1]).toBeCloseTo(102.01)
  })
  test('Yahoo: usa o fuso da bolsa e pula dias sem preço', () => {
    // 23h em São Paulo já é o dia seguinte em UTC.
    const p = lerYahoo(yahoo([10, null, 0, 12], Date.parse('2026-06-11T02:00:00Z')))
    expect(p).toEqual([['2026-06-07', 10], ['2026-06-10', 12]])
    expect(() => lerYahoo(yahooVazio)).toThrow('sem dados')
  })
  test('bitcoin: junta semanas antigas com dias recentes, sem repetir', () => {
    const t = (d: string) => Date.parse(d) / 1000
    const semanas = JSON.stringify({ t: [t('2026-01-05'), t('2026-01-12')], c: ['10', '20'] })
    const dias = JSON.stringify({ t: [t('2026-01-13'), t('2026-01-14')], c: ['21', '22'] })
    expect(lerMercadoBitcoin(semanas, dias, '2026-01-13')).toEqual([['2026-01-11', 10], ['2026-01-13', 21]])
  })
})

describe('período', () => {
  test('volta meses sem pular para o mês seguinte', () => {
    expect(mesesAntes('2026-08-31', 6)).toBe('2026-02-28')
    expect(mesesAntes('2026-12-29', 12)).toBe('2025-12-29')
    expect(mesesAntes('2026-01-15', 120)).toBe('2016-01-15')
  })
  test('datas vão do começo até hoje, sem passar de 121', () => {
    const d = datasDoPeriodo('2026-12-29', '10a')
    expect([d[0], d.at(-1), d.length]).toEqual(['2016-12-29', '2026-12-29', 121])
  })
  test('rendimento parte de zero e repete o último preço nos dias parados', () => {
    const r = rendimentoNoPeriodo([['2025-12-30', 100], ['2026-01-02', 110]], ['2026-01-01', '2026-01-02', '2026-01-04'])!
    expect(r.valores.map(v => Math.round(v!))).toEqual([0, 10, 10])
    expect(r.desde).toBeNull()
  })
  test('sem dados no começo, avisa desde quando eles existem', () => {
    const r = rendimentoNoPeriodo([['2026-03-01', 50], ['2026-06-01', 100]], ['2026-01-01', '2026-03-01', '2026-06-01'])!
    expect(r).toMatchObject({ valores: [null, 0, 100], variacaoPct: 100, desde: '2026-03-01' })
  })
  test('dado atrasado, como o IPCA, para a linha em vez de esticar', () => {
    const r = rendimentoNoPeriodo([['2025-12-31', 100], ['2026-01-31', 101]], ['2026-01-01', '2026-01-31', '2026-02-15', '2026-02-28'])!
    expect(r.valores.map(v => (v === null ? null : Math.round(v)))).toEqual([0, 1, null, null])
    expect(r.variacaoPct).toBeCloseTo(1)
  })
})
