import type { Classe } from '../../common/campos.ts'
import type { Resumo } from '../fechamentos/fechamentos.schema.ts'

export interface Posicao {
  ticker: string
  nome: string
  classe: Classe
  quantidade: number
  custo: number
  precoMedio: number
  /** null quando ainda não há nenhum preço gravado. */
  preco: number | null
  dataPreco: string | null
  /** true quando o preço é de um dia anterior ao mostrado. */
  precoAntigo: boolean
  valor: number | null
  diaValor: number | null
  diaPct: number | null
  resultado: number | null
  resultadoPct: number | null
}

export interface PontoHistorico {
  data: string
  valor: number
  investido: number
  /** Variação só pelos preços do dia. Compras e vendas não entram. */
  diaPct: number | null
  ibovespaPct: number | null
}

export interface Painel {
  data: string | null
  datas: string[]
  valor: number
  investido: number
  resultado: number
  resultadoPct: number
  diaValor: number | null
  diaPct: number | null
  ibovespaPct: number | null
  /** Ativos em carteira que ficaram fora de algum total por falta de preço do dia. */
  semPrecoDoDia: string[]
  lucroRealizado: number
  proventos: number
  posicoes: Posicao[]
  resumo: Resumo | null
  historico: PontoHistorico[]
}
