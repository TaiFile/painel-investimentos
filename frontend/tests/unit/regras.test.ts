import { describe, expect, test } from 'vitest'
import type { Movimento, PontoHistorico } from '../../src/domain/modelos.ts'
import { concentracao, dividirPorClasse, extremos, filtrarPosicoes, juntarLancamentos, lerNumero, mediaQueSobra, procurarMovimentos, proventosPorMes, recortar, rentabilidade, rentabilidadeDesde, somarGanhos } from '../../src/domain/regras.ts'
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

test('média do que sobra ignora o primeiro mês e o atual', () => {
  const mes = (sobrou: number) => ({ mes: '2026-01', entrou: 0, gastou: 0, guardou: 0, sobrou })
  expect(mediaQueSobra([mes(900), mes(100), mes(-20), mes(900)])).toEqual({ valor: 40, meses: 2 })
  expect(mediaQueSobra([mes(900), mes(100)])).toBeNull()
})

test('procurar lançamentos ignora acento e combina os filtros', () => {
  const m = (id: string, descricao: string, tipo: Movimento['tipo'], categoria: string | null): Movimento => ({ id, descricao, tipo, categoria, data: '2026-01-01', valor: 1, cartao: false })
  const lista = [m('1', 'Pão da Vila', 'gasto', 'Mercado'), m('2', 'Farmácia', 'gasto', 'Saúde'), m('3', 'Pix da Vila', 'entrada', null)]
  const ids = (...a: [string, Movimento['tipo'] | 'tudo', string]) => procurarMovimentos(lista, ...a).map(x => x.id).join()
  expect([ids('vila', 'tudo', ''), ids('pao', 'gasto', ''), ids('', 'tudo', 'Saúde'), ids('saude', 'tudo', ''), ids('vila', 'entrada', 'Mercado')]).toEqual(['1,3', '1', '2', '2', ''])
})

describe('somar ganhos da bolsa e da renda fixa', () => {
  const dias = (n: number, valor: number) => Array.from({ length: n }, (_, i) => ({ data: `2026-01-${String(31 - n + 1 + i).padStart(2, '0')}`, valor }))
  test('junta dias e meses, em ordem', () => {
    const s = somarGanhos([
      { vale: 100, dias: [{ data: '2026-01-05', valor: 1 }, { data: '2026-01-07', valor: 2 }], meses: [{ mes: '2026-01', valor: 3 }] },
      { vale: 50, dias: [{ data: '2026-01-05', valor: 10 }, { data: '2026-01-06', valor: 20 }], meses: [{ mes: '2025-12', valor: 7 }, { mes: '2026-01', valor: 30 }] },
    ], '2026-01-08')!
    expect(s.dias).toEqual([{ quando: '2026-01-05', valor: 11 }, { quando: '2026-01-06', valor: 20 }, { quando: '2026-01-07', valor: 2 }])
    expect([s.vale, s.dia.valor, s.mes, s.ano]).toEqual([150, 2, 33, 33])
    expect(s.meses.map(m => m.quando)).toEqual(['2025-12', '2026-01'])
  })
  test('não mostra dias que só uma das fontes guardou', () => {
    const s = somarGanhos([{ vale: 1, dias: dias(30, 1), meses: [] }, { vale: 1, dias: [{ data: '2025-12-01', valor: 5 }, { data: '2026-01-31', valor: 5 }], meses: [] }], '2026-01-31')!
    expect([s.dias.length, s.dias[0].quando, s.dias.at(-1)!.valor]).toEqual([30, '2026-01-02', 6])
  })
  test('sem ganho nenhum', () => { expect(somarGanhos([{ vale: 1, dias: [], meses: [] }], '2026-01-31')).toBeNull() })
})

test('rentabilidade: cada período recomeça do zero', () => {
  const r = { datas: ['2025-03-31', '2025-12-30', '2026-02-27', '2026-03-31'], carteira: [0, 10, 21, 33.1], cdi: [0, 0, 100, 100], ganho: [0, 5, 7, 20], vale: 9 }
  const arredondar = (v: number[]) => v.map(n => Math.round(n * 100) / 100)
  expect(rentabilidadeDesde(r, '12m').carteira[3]).toBeCloseTo(33.1)
  const ano = rentabilidadeDesde(r, 'ano')
  expect([ano.datas[0], arredondar(ano.carteira), arredondar(ano.cdi), ano.ganho]).toEqual(['2025-12-30', [0, 10, 21], [0, 100, 100], [0, 2, 15]])
  // Um mês antes de 31 de março é o fim de fevereiro.
  expect(rentabilidadeDesde(r, '1m').datas).toEqual(['2026-02-27', '2026-03-31'])
})
