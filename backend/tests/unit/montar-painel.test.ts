import { describe, expect, test } from 'vitest'
import type { Dados } from '../../src/features/carteira/carteira.repository.ts'
import { montarPainel } from '../../src/features/carteira/montar-painel.ts'

const dados = (d: Partial<Dados> = {}): Dados => ({
  ativos: [{ ticker: 'AAAA3', nome: 'A', classe: 'Ação' }, { ticker: 'BBBB11', nome: 'B', classe: 'ETF' }],
  operacoes: [
    { data: '2026-01-05', ticker: 'AAAA3', tipo: 'compra', quantidade: 10, centavos: 10_000 },
    { data: '2026-01-05', ticker: 'BBBB11', tipo: 'compra', quantidade: 1, centavos: 5_000 },
  ],
  proventos: [], fechamentos: [], cotacoes: [], ...d,
})
const dia = (data: string, ibovespa_pct: number | null = null) => ({ data, ibovespa_pct, resumo: null })
const preco = (data: string, ticker: string, centavos: number, centavos_anterior: number | null = null) => ({ data, ticker, centavos, centavos_anterior })

describe('montarPainel', () => {
  test('sem fechamento, mostra as posições sem inventar valor', () => {
    const p = montarPainel(dados())
    expect(p).toMatchObject({ data: null, valor: 0, investido: 0, resultado: 0, diaValor: null, historico: [] })
    expect(p.posicoes.map(x => x.preco)).toEqual([null, null])
  })
  test('ativo sem nenhum preço fica fora do valor e do investido', () => {
    const p = montarPainel(dados({ fechamentos: [dia('2026-01-06')], cotacoes: [preco('2026-01-06', 'AAAA3', 1_100, 1_000)] }))
    expect(p).toMatchObject({ valor: 110, investido: 100, resultado: 10, resultadoPct: 10, diaValor: 10, diaPct: 10, semPrecoDoDia: ['BBBB11'] })
  })
  test('sem o preço anterior, não calcula a variação do dia', () => {
    const p = montarPainel(dados({ fechamentos: [dia('2026-01-06')], cotacoes: [preco('2026-01-06', 'AAAA3', 1_100)] }))
    expect(p.diaValor).toBeNull()
    expect(p.posicoes.find(x => x.ticker === 'AAAA3')!.diaPct).toBeNull()
  })
  test('ordena pelo valor e recusa data que não existe', () => {
    const d = dados({ fechamentos: [dia('2026-01-06')], cotacoes: [preco('2026-01-06', 'AAAA3', 100), preco('2026-01-06', 'BBBB11', 9_000)] })
    expect(montarPainel(d).posicoes.map(x => x.ticker)).toEqual(['BBBB11', 'AAAA3'])
    expect(() => montarPainel(d, '2026-01-07')).toThrow(/Não há relatório/)
  })
  test('um dia antigo não enxerga o que veio depois', () => {
    const d = dados({
      fechamentos: [dia('2026-01-06', 1), dia('2026-01-07', -1)],
      cotacoes: [preco('2026-01-06', 'AAAA3', 1_000), preco('2026-01-07', 'AAAA3', 2_000, 1_000)],
      operacoes: [...dados().operacoes, { data: '2026-01-07', ticker: 'AAAA3', tipo: 'compra', quantidade: 90, centavos: 90_000 }],
      proventos: [{ data: '2026-01-06', centavos: 100 }, { data: '2026-01-07', centavos: 200 }],
    })
    expect(montarPainel(d, '2026-01-06')).toMatchObject({ valor: 100, proventos: 1, ibovespaPct: 1 })
    expect(montarPainel(d)).toMatchObject({ valor: 2000, proventos: 3, ibovespaPct: -1 })
  })
})
