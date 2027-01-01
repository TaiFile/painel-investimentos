import { describe, expect, test } from 'vitest'
import { liderancas, garantiaPeloNome, mudarCenario, pontoDeVirada, testarCenarios } from '../../src/domain/analise-renda-fixa.ts'
import { aliquotaRegressiva, compararDesde, compararRendaFixa, comPercentual, constante, evolucao, longoPrazo, mediaAoAno, mesesAntes, renderRendaFixa } from '../../src/domain/calculadoras.ts'
import { projetarFocus } from '../../src/domain/projecao.ts'
import { afastar, escalaComum, escalaDeRendimento } from '../../src/domain/escala.ts'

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
  const c = { valor: 10_000, meses: 24, cdi: constante(13.65, 24), ipca: constante(4.5, 24) }
  test.each([[1, 22.5], [180, 22.5], [181, 20], [360, 20], [361, 17.5], [720, 17.5], [721, 15]])('IR com %i dias é %f%%', (dias, a) => { expect(aliquotaRegressiva(dias)).toBe(a) })
  test('percentual do CDI com IR regressivo', () => {
    const r = renderRendaFixa({ nome: 'CDB', tipo: 'cdi', taxa: 110, imposto: 'regressivo' }, c)
    expect(r.aliquota).toBe(15)
    expect([r.bruto, r.ir, r.liquido].map(n => +n.toFixed(2))).toEqual([13251.03, 487.65, 12763.38])
    expect(r.equivaleCdi).toBeNull() // já é um CDB regressivo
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
    expect(renderRendaFixa({ nome: '', tipo: 'prefixado', taxa: 10, imposto: 'isento' }, { ...c, cdi: constante(0, 24) }).equivaleCdi).toBeNull()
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

describe('projeção pelo Focus', () => {
  // Medianas reais de 24/12/2026.
  const anos = (inicio: number, ...v: number[]) => v.map((valor, i) => ({ ano: inicio + i, valor }))
  const focus = { data: '2026-12-24', antigo: false, selic: anos(2027, 12.75, 11, 10.5, 10, 10), ipca: anos(2026, 5.2133, 5.3818, 4.0952, 4, 3.95) }
  const taxas = { selic: 13.75, cdi: 13.65, ipca12m: 4.82 }
  test.each([[1, 13.6085, 5.3818], [12, 13.1520, 5.3818], [24, 12.4659, 4.7365], [60, 11.1219, 4.2739], [120, 10.5093, 4.1118]])('em %i meses: CDI %f e IPCA %f', (meses, cdi, ipca) => {
    const p = projetarFocus(focus, taxas, '2026-12-29', meses)
    expect(p.cdi).toHaveLength(meses)
    expect(mediaAoAno(p.cdi)).toBeCloseTo(cdi, 3)
    expect(mediaAoAno(p.ipca)).toBeCloseTo(ipca, 3)
  })
  test('ignora a projeção de um ano que já acabou e funciona sem as taxas de hoje', () => {
    const p = projetarFocus({ ...focus, selic: anos(2025, 99, 12), ipca: anos(2025, 99, 5) }, null, '2026-01-01', 6)
    expect(mediaAoAno(p.cdi)).toBeCloseTo(11.9)
    expect(mediaAoAno(p.ipca)).toBeCloseTo(5)
  })
})

describe('análise da renda fixa', () => {
  const caindo = { valor: 10_000, meses: 24, cdi: [...constante(14, 12), ...constante(10, 12)], ipca: constante(4, 24) }
  const cdb = { id: 1, nome: 'CDB', tipo: 'cdi', taxa: 110, imposto: 'regressivo' } as const
  const pre = { id: 2, nome: 'Prefixado', tipo: 'prefixado', taxa: 13.4, imposto: 'regressivo' } as const
  const lci = { id: 3, nome: 'LCI', tipo: 'cdi', taxa: 92, imposto: 'isento' } as const

  test('segue a taxa de cada mês, e a linha termina no mesmo valor do resultado', () => {
    const e = evolucao(cdb, caindo)
    expect(e).toHaveLength(25)
    expect(e[0]).toBe(10_000)
    expect(e[6]).toBeCloseTo(10597.7902, 2) // com 20% de IR
    expect(e[24]).toBeCloseTo(12402.9427, 2)
    expect(renderRendaFixa(cdb, caindo).liquido).toBeCloseTo(e[24])
  })
  test('mostra quem lidera em cada trecho, sem buracos', () => {
    const t = liderancas([cdb, lci], caindo)
    // No começo o IR de 22,5% pesa e a isenta ganha.
    expect(t[0]).toMatchObject({ id: 3, de: 1 })
    expect(t.at(-1)!.ate).toBe(24)
    t.slice(1).forEach((x, i) => expect(x.de).toBe(t[i].ate + 1))
  })
  test('cenários: juros maiores ajudam o CDI e não mexem no prefixado', () => {
    const [base, maiores, menores] = testarCenarios([cdb, pre], caindo)
    expect(maiores.liquidos.get(1)).toBeGreaterThan(base.liquidos.get(1)!)
    expect(maiores.liquidos.get(2)).toBeCloseTo(base.liquidos.get(2)!)
    expect(maiores.vencedor).toBe(1)
    expect(menores.vencedor).toBe(2)
  })
  test('ponto de virada: logo antes dele o líder é o mesmo, nele já é outro', () => {
    const v = pontoDeVirada([cdb, pre], caindo, 'juros')!
    const lider = (p: number) => compararRendaFixa([cdb, pre], mudarCenario(caindo, p, 0))[0].id
    expect(lider(0)).not.toBe(v.id)
    expect(lider(v.pontos)).toBe(v.id)
    expect(lider(v.pontos - Math.sign(v.pontos) * 0.25)).toBe(lider(0))
    expect(pontoDeVirada([cdb, pre], caindo, 'inflacao')).toBeNull()
  })
  test('juros não ficam negativos', () => { expect(Math.min(...mudarCenario(caindo, -20, -20).cdi)).toBe(0) })
  test.each([['CDB do banco', 'fgc'], ['LCI ou LCA', 'fgc'], ['Tesouro IPCA+', 'tesouro'], ['Debênture da empresa', 'sem'], ['CRI', 'sem'], ['Investimento 4', 'desconhecida']])('garantia de %s: %s', (nome, g) => { expect(garantiaPeloNome(nome)).toBe(g) })
  test('valores em reais usam sempre a régua comum', () => { expect(escalaComum([0, 5000])).toMatchObject({ proporcional: false, marcas: [0, 2000, 4000] }) })
})

const opcao = (id: string, niveis: (number | null)[], ate = '2026-01-04') => ({ id, nome: id.toUpperCase(), detalhe: '', ate, niveis })
const dias = ['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04']

test('comparativo: todos começam no dia em que o último passou a ter dados', () => {
  const r = compararDesde(dias, [opcao('a', [1, 2, 2, 3]), opcao('b', [null, 1, 1, 1.2])], 1000)
  expect(r.datas).toEqual(dias.slice(1))
  expect(r.linhas.map(l => [l.id, Math.round(l.final), Math.round(l.ganho), Math.round(l.pct)])).toEqual([['a', 1500, 500, 50], ['b', 1200, 200, 20]])
  expect(r.seguraram).toEqual(['B'])
  expect(compararDesde(dias, [opcao('a', [1, 1, 1, 1])], 1000).seguraram).toEqual([])
})

test('comparativo: índice atrasado usa o último dado, e o que não saiu no período fica fora', () => {
  const atrasado = opcao('ipca', [1, 1.01, null, null], '2026-01-02')
  expect(compararDesde(dias, [atrasado], 100).linhas[0].final).toBeCloseTo(101)
  const r = compararDesde(dias, [atrasado, opcao('b', [null, 1, 1, 1.2])], 100)
  expect([r.linhas.map(l => l.id), r.semDado]).toEqual([['b'], ['IPCA']])
  expect(compararDesde(dias, [opcao('novo', [null, null, null, 1])], 100).linhas).toEqual([])
})

test('comparativo: percentual do CDI e datas em meses', () => {
  expect(comPercentual([null, 1, 1.0005 ** 252], 120)[2]).toBeCloseTo((1 + 0.0005 * 1.2) ** 252, 4)
  expect([mesesAntes('2026-12-31', 1), mesesAntes('2026-03-31', 1), mesesAntes('2026-01-15', 12), mesesAntes('2026-12-31', 12)]).toEqual(['2026-11-30', '2026-02-28', '2025-01-15', '2025-12-31'])
})
