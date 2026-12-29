import { describe, expect, test } from 'vitest'
import { aliquotaRegressiva, compararRendaFixa, longoPrazo, renderRendaFixa } from '../../src/domain/calculadoras.ts'
import { afastar, escalaDeRendimento } from '../../src/domain/escala.ts'

// Os números esperados foram calculados à parte, em Python.
describe('longo prazo', () => {
  const base = { inicial: 1000, aporte: 300, taxa: 10, anos: 2, inflacao: 5, corrigirAporte: false }
  test('juros compostos com aporte no fim do mês', () => {
    const anos = longoPrazo(base)
    expect(anos).toHaveLength(3)
    expect(anos[0]).toEqual({ ano: 0, investido: 1000, total: 1000, real: 1000 })
    expect(anos[2].investido).toBe(8200)
    expect(anos[2].total).toBeCloseTo(9110.54, 1)
    expect(anos[2].real).toBeCloseTo(8263.53, 1)
  })
  test('sem rendimento, o total é o que foi colocado', () => {
    expect(longoPrazo({ ...base, taxa: 0 })[2].total).toBeCloseTo(8200)
  })
  test('aporte corrigido sobe uma vez por ano, a partir do segundo', () => {
    expect(longoPrazo({ inicial: 0, aporte: 100, taxa: 0, anos: 2, inflacao: 10, corrigirAporte: true })[2].investido).toBeCloseTo(2520)
  })
})

describe('renda fixa', () => {
  const c = { valor: 10_000, meses: 24, cdi: 13.65, ipca: 4.5 }
  test.each([[1, 22.5], [180, 22.5], [181, 20], [360, 20], [361, 17.5], [720, 17.5], [721, 15]])('IR com %i dias é %f%%', (dias, a) => { expect(aliquotaRegressiva(dias)).toBe(a) })
  test('percentual do CDI com IR regressivo', () => {
    const r = renderRendaFixa({ nome: 'CDB', tipo: 'cdi', taxa: 110, imposto: 'regressivo' }, c)
    expect(r.aliquota).toBe(15)
    expect([r.bruto, r.ir, r.liquido].map(n => +n.toFixed(2))).toEqual([13251.03, 487.65, 12763.38])
    expect(r.equivaleCdi).toBeCloseTo(110)
  })
  test('isento, 5% e quanto o CDB teria de pagar para empatar', () => {
    const lci = { nome: 'LCI', tipo: 'cdi', taxa: 92 } as const
    const isenta = renderRendaFixa({ ...lci, imposto: 'isento' }, c)
    expect(isenta).toMatchObject({ aliquota: 0, ir: 0 })
    expect(isenta.liquido).toBeCloseTo(12654.64, 1)
    expect(isenta.equivaleCdi).toBeCloseTo(106.21, 1)
    expect(renderRendaFixa({ ...lci, imposto: 'cinco' }, c).liquido).toBeCloseTo(12521.91, 1)
  })
  test('IPCA soma a inflação e o imposto pega os dois; prefixado de 6 meses paga 20%', () => {
    expect(renderRendaFixa({ nome: '', tipo: 'ipca', taxa: 7, imposto: 'regressivo' }, c).liquido).toBeCloseTo(12127.21, 1)
    const pre = renderRendaFixa({ nome: '', tipo: 'prefixado', taxa: 12, imposto: 'regressivo' }, { ...c, meses: 6 })
    expect(pre.aliquota).toBe(20)
    expect(pre.liquido).toBeCloseTo(10466.40, 1)
  })
  test('ordena pelo que sobra, não pela taxa anunciada', () => {
    const l = compararRendaFixa([
      { nome: 'CDB 105%', tipo: 'cdi', taxa: 105, imposto: 'regressivo' }, { nome: 'LCI 95%', tipo: 'cdi', taxa: 95, imposto: 'isento' },
    ], c)
    expect(l.map(x => x.nome)).toEqual(['LCI 95%', 'CDB 105%'])
  })
  test('sem CDI, não inventa equivalência', () => {
    expect(renderRendaFixa({ nome: '', tipo: 'prefixado', taxa: 10, imposto: 'isento' }, { ...c, cdi: 0 }).equivaleCdi).toBeNull()
  })
})

describe('escala do gráfico', () => {
  test('comum: marcas redondas que incluem o zero', () => {
    const e = escalaDeRendimento([-8, 23])
    expect(e.proporcional).toBe(false)
    expect(e.marcas).toEqual([0, 10, 20])
    expect(e.posicao(23)).toBeGreaterThan(e.posicao(0))
  })
  test('proporcional quando um rende muito mais: dobrar ocupa sempre a mesma altura', () => {
    const e = escalaDeRendimento([-40, 3000])
    expect(e.proporcional).toBe(true)
    expect(e.marcas).toContain(0)
    expect(e.posicao(100) - e.posicao(0)).toBeCloseTo(e.posicao(300) - e.posicao(100))
  })
  test('aguenta tudo zerado', () => { expect(Number.isFinite(escalaDeRendimento([0, 0]).posicao(0))).toBe(true) })
  test('afasta rótulos colados sem sair do limite nem trocar a ordem', () => {
    expect(afastar([10, 12, 50], 16, 100)).toEqual([10, 26, 50])
    expect(afastar([95, 90], 16, 100)).toEqual([100, 84])
  })
})
