// Único arquivo que conhece os endereços do back.
import type {
  Comparacao, DetalheAtivo, Focus, Indices, MeuDia, Noticias, NovaOperacao, NovoProvento, Operacao, Painel, PeriodoIndices, Provento, ResultadoImportacao, Taxas,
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
  meuDia: () => pedir<MeuDia>('/meu-dia'),
  indices: (periodo: PeriodoIndices) => pedir<Indices>(`/indices?periodo=${periodo}`),
  taxas: () => pedir<Taxas>('/taxas'),
  focus: () => pedir<Focus | null>('/focus'),
  noticias: () => pedir<Noticias>('/noticias'),
  importarB3: (arquivo: File) => pedir<ResultadoImportacao>('/importacao-b3', {
    method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: arquivo,
  }),
}
