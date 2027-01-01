import type { Painel, Posicao } from '../../src/domain/modelos.ts'

export const posicao = (p: Partial<Posicao> = {}): Posicao => ({
  ticker: 'EXMP3', nome: 'Empresa Exemplo', classe: 'Ação', quantidade: 10, custo: 300, precoMedio: 30, preco: 33, dataPreco: '2026-01-06',
  precoAntigo: false, valor: 330, diaValor: 10, diaPct: 3.13, resultado: 30, resultadoPct: 10, ...p,
})
export const painel = (p: Partial<Painel> = {}): Painel => ({
  data: '2026-01-06', datas: ['2026-01-06'], valor: 900, investido: 870, resultado: 30, resultadoPct: 3.448, diaValor: 4, diaPct: 0.446, ibovespaPct: -0.2,
  semPrecoDoDia: [], lucroRealizado: 0, proventos: 4.8,
  posicoes: [
    posicao({ ticker: 'FICT11', nome: 'Fictício Logística FII', classe: 'Fundo imobiliário', quantidade: 6, custo: 570, precoMedio: 95, preco: 95, valor: 570, diaValor: -6, diaPct: -1.04, resultado: 0, resultadoPct: 0 }),
    posicao(),
  ],
  resumo: { destaques: [{ titulo: 'Bolsa', texto: 'Dia calmo.' }], fiqueDeOlho: [], fontes: [] },
  historico: [{ data: '2026-01-06', valor: 900, investido: 870, diaPct: 0.446, ibovespaPct: -0.2 }], desligados: [], ...p,
})
/** O Intl usa espaço inseparável depois de R$. */
export const limpo = (s: string | null | undefined) => (s ?? '').replace(/\u00a0/g, ' ')
