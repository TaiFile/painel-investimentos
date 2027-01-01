// Único arquivo que conhece os endereços do back.
import type {
  Atualizacoes, Comparacao, Comparativo, CorrecaoDoCofrinho, DetalheAtivo, Diferenca, Evolucao, Focus, Gastos, Indices, Investimento, MeuDia, Noticias, NovaOperacao, NovoProvento, Operacao, Painel, PeriodoEvolucao, PeriodoIndices, PrecosDoAtivo, Provento, RendaFixa, RespostaGanhos, RespostaRentabilidade, ResultadoImportacao, Taxas,
} from '../domain/modelos.ts'
import { pedir } from './http.ts'

const enviar = (corpo: unknown): RequestInit => ({
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo),
})

export const painelApi = {
  painel: (data?: string) => pedir<Painel>(`/painel${data ? `?data=${data}` : ''}`),
  operacoes: () => pedir<Operacao[]>('/operacoes'),
  proventos: () => pedir<Provento[]>('/proventos'),
  registrarOperacao: (op: NovaOperacao) => pedir<{ id: number }>('/operacoes', enviar(op)),
  excluirOperacao: (id: number) => pedir<void>(`/operacoes/${id}`, { method: 'DELETE' }),
  registrarProvento: (p: NovoProvento) => pedir<{ id: number }>('/proventos', enviar(p)),
  excluirProvento: (id: number) => pedir<void>(`/proventos/${id}`, { method: 'DELETE' }),
  ativo: (ticker: string) => pedir<DetalheAtivo>(`/ativos/${encodeURIComponent(ticker)}`),
  comparacao: (data: string) => pedir<{ comparacao: Comparacao | null }>(`/comparacao?data=${data}`),
  evolucao: (periodo: PeriodoEvolucao, ticker = '', comparar = '') =>
    pedir<Evolucao>(`/evolucao?${new URLSearchParams({ periodo, ...(ticker && { ticker }), ...(comparar && { comparar }) })}`),
  comparativo: (desde: string) => pedir<Comparativo>(`/comparativo?desde=${desde}`),
  rendaFixa: () => pedir<RendaFixa>('/renda-fixa'),
  corrigirCofrinho: (c: CorrecaoDoCofrinho) => pedir<void>('/renda-fixa/conferidos', enviar(c)),
  diferencas: () => pedir<Diferenca[]>('/corretora/diferencas'),
  rentabilidade: () => pedir<RespostaRentabilidade>('/rentabilidade'),
  investimentos: () => pedir<Investimento[]>('/investimentos'),
  escolherInvestimento: (id: string, ligado: boolean) => pedir<void>('/investimentos/escolhas', enviar({ id, ligado })),
  gastos: (mes: string) => pedir<Gastos>(`/gastos${mes && `?mes=${mes}`}`),
  escolherCategoria: (lancamento: string, categoria: string) => pedir<void>('/gastos/categorias', enviar({ lancamento, categoria })),
  limitarGasto: (categoria: string, valor: number | null) => pedir<void>('/gastos/limites', enviar({ categoria, valor })),
  ganhos: (ticker = '') => pedir<RespostaGanhos>(`/ganhos${ticker && `?ticker=${encodeURIComponent(ticker)}`}`),
  precos: (ticker: string, periodo: PeriodoEvolucao) => pedir<{ precos: PrecosDoAtivo | null }>(`/ativos/${encodeURIComponent(ticker)}/precos?periodo=${periodo}`),
  meuDia: () => pedir<MeuDia>('/meu-dia'),
  atualizacoes: () => pedir<Atualizacoes>('/atualizacoes'),
  indices: (periodo: PeriodoIndices) => pedir<Indices>(`/indices?periodo=${periodo}`),
  taxas: () => pedir<Taxas>('/taxas'),
  focus: () => pedir<Focus | null>('/focus'),
  noticias: () => pedir<Noticias>('/noticias'),
  importarB3: (arquivo: File) => pedir<ResultadoImportacao>('/importacao-b3', {
    method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: arquivo,
  }),
}
