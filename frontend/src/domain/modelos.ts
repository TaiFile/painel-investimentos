// O que o painel mostra. Valores em reais (number).
export type Classe = 'Ação' | 'ETF' | 'Fundo imobiliário'
export type TipoOperacao = 'compra' | 'venda'

export interface Operacao {
  id: number
  data: string
  ticker: string
  tipo: TipoOperacao
  quantidade: number
  valor: number
}

export interface Provento {
  id: number
  data: string
  ticker: string
  tipo: string
  valor: number
}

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

export interface Resumo {
  destaques: { titulo: string; texto: string }[]
  fiqueDeOlho: string[]
  fontes: { titulo: string; url: string }[]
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

export interface NovaOperacao {
  data: string
  tipo: TipoOperacao
  ticker: string
  quantidade: number
  precoUnitario: number
  nome?: string
  permitirRepetida?: boolean
}

export interface ResultadoImportacao { novas: number; jaExistiam: number; ignoradas: string[] }

export interface NovoProvento { data: string; ticker: string; tipo: string; valor: number }

export interface Meta { id: number; nome: string; valorAlvo: number; prazo: string | null }
export type NovaMeta = { nome: string; valorAlvo: number; prazo?: string }

export interface DetalheAtivo {
  ticker: string
  nome: string
  classe: Classe
  precos: { data: string; preco: number }[]
  operacoes: Operacao[]
  proventos: Provento[]
}
