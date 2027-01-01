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
  /** Entrou sozinha, a partir da corretora. */
  daCorretora?: boolean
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
  /** Ativos desligados nas configurações. Não entram em nada acima. */
  desligados: string[]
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

export type PeriodoIndices = '1m' | '6m' | '1a' | '5a' | '10a'
export type PeriodoEvolucao = PeriodoIndices | 'tudo'
/** Em reais, um valor para cada data. */
export interface Evolucao {
  datas: string[]
  valor: number[]
  colocado: number[]
  /** O mesmo dinheiro no índice pedido. null sem pedido ou sem dados desde o começo. */
  comparado: number[] | null
  semPreco: string[]
}
/** Em reais, com os rendimentos. O pct é sobre o que valia antes mais o que foi comprado no período. */
export interface Ganho { valor: number; pct: number }
export interface ResumoDeGanhos { dia: Ganho; mes: Ganho; ano: Ganho; total: Ganho }
export interface Ganhos {
  /** O último dia com preço. */
  dia: string
  desde: string
  colocado: number
  vale: number
  resumo: ResumoDeGanhos
  dias: { data: string; ganho: Ganho }[]
  meses: { mes: string; ganho: Ganho }[]
  porAtivo: GanhosDoAtivo[]
}
/** `desde`: a primeira compra. `recebido`: os rendimentos que caíram na conta. */
export interface GanhosDoAtivo { ticker: string; resumo: ResumoDeGanhos; desde: string; recebido: number; dias: { data: string; ganho: Ganho }[] }
export interface RespostaGanhos { ganhos: Ganhos | null; semPreco: string[] }
/** Título, conta que rende ou cofrinho. O valor do cofrinho é calculado, porque o banco não informa. */
export interface Aplicacao {
  id: string
  tipo: 'titulo' | 'conta' | 'cofrinho'
  instituicao: string
  nome: string
  taxa: string | null
  vencimento: string | null
  valor: number
  em: string
  /** O último dia com ganho desta aplicação. */
  dia: string | null
  ganhoDia: number
  ganhoMes: number
  ganhoAno: number
  ganhoTotal: number
  /** null para o saldo em conta. */
  pct: { dia: number; mes: number; ano: number; total: number } | null
  dias: { data: string; valor: number }[]
  desde: string
  /** Só nos cofrinhos: a taxa de hoje. */
  percentualCdi: number | null
  /** As que a pessoa informou, da mais antiga para a mais nova. Vazia num cofrinho: os 100% são suposição. */
  taxas: { desde: string | null; percentual: number; limite: number | null }[]
  conferidoEm: string | null
}
export interface RendaFixa {
  /** false sem as chaves da Pluggy. */
  ligada: boolean
  total: number
  dia: string | null
  ganhoDia: number
  ganhoMes: number
  dias: { data: string; valor: number }[]
  meses: { mes: string; valor: number }[]
  aplicacoes: Aplicacao[]
}
/** Só o que vier preenchido muda. Sem `desde`, a taxa vale desde o começo. */
export interface CorrecaoDoCofrinho { aplicacao: string; valor: number | null; percentualCdi: number | null; limite: number | null; desde: string | null }
export interface PrecosDoAtivo {
  datas: string[]
  precos: number[]
  maxima12m: number
  minima12m: number
  meses: { mes: string; pct: number }[]
}

/** `em`: a última vez que deu certo. `erro`: por que a última tentativa falhou. */
export interface Automatica { em: string | null; erro: string | null }
export interface Atualizacoes {
  precos: Automatica | null
  rendimentos: Automatica | null
  /** O preço dos títulos do Tesouro. null sem nenhum título. */
  tesouro: Automatica | null
  /** false sem as chaves da Pluggy. */
  rendimentosLigados: boolean
  /** O que o Claude gravou pelo MCP. */
  claude: { ferramenta: string; em: string } | null
}

export interface Indice {
  id: string
  nome: string
  detalhe: string
  unidade: 'pontos' | 'reais' | 'pct'
  /** O que o número atual mede, como "ao ano". */
  medida: string
  grupo: 'mercado' | 'carteira'
  atual: number | null
  /** Dia do último dado. */
  data: string
  /** A fonte não respondeu agora; o dado é o último que chegou. */
  antigo: boolean
  /** Preenchido quando os dados começam depois do início do período. */
  desde: string | null
  /** null quando nada foi divulgado dentro do período. */
  variacaoPct: number | null
  /** Do penúltimo dado ao último. null para Selic e CDI. */
  ultimaPct: number | null
  /** Só para Selic, CDI e IPCA: a taxa em cada data. */
  taxas: (number | null)[] | null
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

export interface ResumoDoMes { mes: string; entrou: number; gastou: number; /** O que foi para cofrinhos e investimentos. */ guardou: number; /** Entrou menos gastou. */ sobrou: number }
/** `antes`: no mês anterior. No mês atual, só até o mesmo dia. */
export interface GastoPorCategoria { categoria: string; valor: number; vezes: number; antes: number; limite: number | null }
export interface ContaFixa { descricao: string; categoria: string; valor: number; dia: number; ultima: string }
export interface CartaoDeCredito { instituicao: string; usado: number; limite: number | null; vencimento: string | null }
export type TipoMovimento = 'entrada' | 'gasto' | 'guardado'
/** Num estorno ou numa devolução, `valor` é negativo. */
export interface Movimento { id: string; data: string; descricao: string; tipo: TipoMovimento; valor: number; categoria: string | null; cartao: boolean }
export interface Gastos {
  /** false sem as chaves da Pluggy no .env. */
  ligado: boolean
  instituicoes: string[]
  meses: ResumoDoMes[]
  mes: ResumoDoMes | null
  categorias: GastoPorCategoria[]
  /** O gasto somado até cada dia, a partir do dia 1. */
  ritmo: { atual: number[]; anterior: number[] }
  fixas: ContaFixa[]
  cartoes: CartaoDeCredito[]
  movimentos: Movimento[]
  opcoes: string[]
}

/** `valor`: null sem preço ou depois de vender tudo. */
export interface Investimento { id: string; grupo: 'bolsa' | 'renda fixa'; nome: string; detalhe: string; valor: number | null; ligado: boolean }

/** Um valor por data. A primeira data é o ponto de partida. `carteira` e `cdi` em %, `ganho` em reais. */
export interface Rentabilidade { datas: string[]; carteira: number[]; cdi: number[]; ganho: number[]; /** Quanto tudo vale agora. */ vale: number }
export interface RespostaRentabilidade { rentabilidade: Rentabilidade | null; semPreco: string[] }
export type PeriodoRentabilidade = '1m' | '6m' | 'ano' | '12m'

/** O painel e a corretora não concordam sobre quanto a pessoa tem. `em`: a que dia a corretora se refere. */
export interface Diferenca { ticker: string; noPainel: number; naCorretora: number; em: string }

/** Um investimento da pessoa ou um índice, no comparativo. */
export interface LinhaDoComparativo {
  id: string
  nome: string
  detalhe: string
  /** O último dado. O IPCA sai com atraso. */
  ate: string
  /** Quanto valeria o que valia 1 no primeiro dado. null antes dele e depois do último. */
  niveis: (number | null)[]
}
export interface Comparativo { datas: string[]; investimentos: LinhaDoComparativo[]; indices: LinhaDoComparativo[]; semDados: string[] }
