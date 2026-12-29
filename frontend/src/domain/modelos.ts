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

/** Ganhos em reais, antes de impostos. null quando a fonte não respondeu. */
export interface Comparacao { data: string; desde: string; carteira: number; cdi: number | null; ibovespa: number | null }

export interface PontoDeAtencao { ticker: string; tipo: 'queda-no-mes' | 'alta-no-mes' | 'longe-da-maxima' | 'concentracao'; pct: number }
export interface MeuDia {
  data: string | null
  variacao: number | null
  variacaoPct: number | null
  ibovespaPct: number | null
  /** Do que mais mexeu, em reais, ao que menos mexeu. */
  ativos: { ticker: string; variacaoPct: number; variacao: number }[]
  pontos: PontoDeAtencao[]
  semPreco: string[]
}

export interface DetalheAtivo {
  ticker: string
  nome: string
  classe: Classe
  precos: { data: string; preco: number }[]
  operacoes: Operacao[]
  proventos: Provento[]
}

export type PeriodoIndices = '6m' | '1a' | '5a' | '10a'
export interface Indice {
  id: string
  nome: string
  detalhe: string
  unidade: 'pontos' | 'reais' | 'pct'
  grupo: 'mercado' | 'carteira'
  atual: number | null
  /** Dia do último dado. */
  data: string
  /** A fonte não respondeu agora; o dado é o último que chegou. */
  antigo: boolean
  /** Preenchido quando os dados começam depois do início do período. */
  desde: string | null
  variacaoPct: number
  /** Rendimento em % desde o começo do período, um para cada data. */
  valores: (number | null)[]
}
export interface Indices { periodo: PeriodoIndices; datas: string[]; indices: Indice[]; falhas: string[] }
/** Em % ao ano. null quando a fonte não respondeu. */
export interface Taxas { selic: number | null; cdi: number | null; ipca12m: number | null }

export interface ProjecaoAnual { ano: number; valor: number }
/** Medianas do Relatório Focus, do Banco Central, para o fim de cada ano, em %. */
export interface Focus { data: string; selic: ProjecaoAnual[]; ipca: ProjecaoAnual[]; antigo: boolean }

export type TemaNoticia = 'brasil' | 'bitcoin'
export interface Noticia { titulo: string; url: string; publicadaEm: string; fonte: string; tema: TemaNoticia; /** Ativos da carteira citados no título. */ ativos: string[] }
export interface Noticias { noticias: Noticia[]; falhas: string[] }
