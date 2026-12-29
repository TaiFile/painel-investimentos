import { describe, expect, test } from 'vitest'
import type { PontoHistorico } from '../../src/domain/modelos.ts'
import { concentracao, dividirPorClasse, extremos, filtrarPosicoes, juntarLancamentos, lerNumero, mesesDesde, proventosPorMes, recortar, rentabilidade } from '../../src/domain/regras.ts'
import { painel, posicao } from '../apoio/exemplos.ts'

test.each([
  ['10.000', 10_000], ['1.234,56', 1234.56], ['1.234.567', 1_234_567], ['98,00', 98], ['1234.56', 1234.56], ['0.005', 0.005], ['0,5', 0.5], [' 7 ', 7],
])('lerNumero("%s") = %d', (texto, n) => { expect(lerNumero(texto)).toBe(n) })
test.each(['', 'abc', '1,2,3'])('lerNumero("%s") não é número', t => { expect(lerNumero(t)).toBeNaN() })

const ponto = (data: string, diaPct: number | null, ibovespaPct: number | null): PontoHistorico => ({ data, valor: 1, investido: 1, diaPct, ibovespaPct })

describe('rentabilidade', () => {
  test('encadeia os dias a partir do zero', () => {
    const r = rentabilidade([ponto('2026-01-01', 5, 5), ponto('2026-01-02', 10, 1), ponto('2026-01-03', 10, -1)])
    expect(r.map(x => +x.carteira.toFixed(4))).toEqual([0, 10, 21])
    expect(r.map(x => +x.ibovespa.toFixed(4))).toEqual([0, 1, -0.01])
  })
  test('dia sem Ibovespa não conta para nenhum dos dois', () => {
    const r = rentabilidade([ponto('2026-01-01', 0, 0), ponto('2026-01-02', 50, null), ponto('2026-01-03', 10, 1)])
    expect(+r[2].carteira.toFixed(4)).toBe(10)
    expect(+r[2].ibovespa.toFixed(4)).toBe(1)
  })
})

describe('recortar', () => {
  const p = ['2025-01-01', '2026-01-01', '2026-01-20', '2026-01-25'].map(data => ({ data }))
  test('conta do último dia gravado', () => { expect(recortar(p, 7).map(x => x.data)).toEqual(['2026-01-20', '2026-01-25']) })
  test('mantém dois pontos mesmo com lacuna', () => { expect(recortar(p.slice(0, 2), 7)).toHaveLength(2) })
  test('Tudo não corta nada', () => { expect(recortar(p, Infinity)).toHaveLength(4) })
})

describe('concentração', () => {
  test('peso do maior ativo', () => {
    expect(concentracao([posicao({ valor: 25 }), posicao({ ticker: 'MAIR3', valor: 75 })])).toMatchObject({ pesoMaior: 0.75, quantidade: 2, maior: { ticker: 'MAIR3' } })
  })
  test('ignora ativo sem preço e devolve nulo sem valor', () => {
    expect(concentracao([posicao({ valor: 100 }), posicao({ valor: null })])!.quantidade).toBe(1)
    expect(concentracao([posicao({ valor: null })])).toBeNull()
  })
})

test('extremos: os dois melhores e os dois piores, sem repetir', () => {
  const l = [5, -9, 3, null, 1, -2].map((resultado, i) => posicao({ ticker: `A${i}`, resultado }))
  expect(extremos(l).map(p => p.resultado)).toEqual([5, 3, -2, -9])
  expect(extremos(l.slice(0, 3)).map(p => p.resultado)).toEqual([5, 3, -9])
})
test.each([['2026-12-01', 1], ['2026-11-30', 2], ['2025-12-31', 13], ['2027-01-01', 1]])('meses desde %s até dezembro: %i', (d, n) => { expect(mesesDesde(d, '2026-12-29')).toBe(n) })

test('proventos por mês cobre 12 meses e atravessa o ano', () => {
  const p = (data: string, valor: number) => ({ id: 1, ticker: 'A', tipo: 'Rendimento', data, valor })
  const m = proventosPorMes([p('2026-01-31', 1), p('2026-01-02', 2), p('2025-02-01', 4), p('2025-01-31', 99)], '2026-01-15')
  expect(m).toHaveLength(12)
  expect([m[0], m[11]]).toEqual([{ mes: '2025-02', valor: 4 }, { mes: '2026-01', valor: 3 }])
})

test('busca ignora acento e maiúsculas, e respeita o tipo', () => {
  const l = painel().posicoes
  expect(filtrarPosicoes(l, 'logistica', null).map(p => p.ticker)).toEqual(['FICT11'])
  expect(filtrarPosicoes(l, 'exmp', 'Fundo imobiliário')).toEqual([])
  expect(filtrarPosicoes(l, '', null)).toHaveLength(2)
})

test('divide por tipo, do maior para o menor', () => {
  expect(dividirPorClasse(painel().posicoes)).toEqual([{ classe: 'Fundo imobiliário', valor: 570 }, { classe: 'Ação', valor: 330 }])
})

test('junta lançamentos do mais novo para o mais antigo', () => {
  const o = { id: 1, data: '2026-01-05', ticker: 'A', tipo: 'compra' as const, quantidade: 1, valor: 1 }
  const l = juntarLancamentos([o], [{ id: 1, data: '2026-01-15', ticker: 'A', tipo: 'Rendimento', valor: 1 }])
  expect(l.map(x => x.origem)).toEqual(['provento', 'operacao'])
})
