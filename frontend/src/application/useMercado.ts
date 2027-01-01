import type { PeriodoEvolucao, PeriodoIndices } from '../domain/modelos.ts'
import { painelApi } from '../infrastructure/painel.api.ts'
import { useConsulta } from './useConsulta.ts'

export const useIndices = (periodo: PeriodoIndices) => useConsulta(() => painelApi.indices(periodo), periodo)
export const useComparacao = (data: string, versao: number) => useConsulta(() => painelApi.comparacao(data), `${data}|${versao}`)
export const useAtualizacoes = (versao: number) => useConsulta(painelApi.atualizacoes, String(versao)).dados
export const useEvolucao = (periodo: PeriodoEvolucao, ticker: string, comparar: string, versao: number) =>
  useConsulta(() => painelApi.evolucao(periodo, ticker, comparar), `${periodo}|${ticker}|${comparar}|${versao}`)
export const useComparativo = (desde: string, versao: number) => useConsulta(() => painelApi.comparativo(desde), `${desde}|${versao}`)
export const useRendaFixa = (versao: number) => useConsulta(painelApi.rendaFixa, String(versao))
export const useRentabilidade = (versao: number) => useConsulta(painelApi.rentabilidade, String(versao))
export const useDiferencas = (versao: number) => useConsulta(painelApi.diferencas, String(versao)).dados
export const useInvestimentos = (versao: number) => useConsulta(painelApi.investimentos, String(versao))
export const useGanhos = (versao: number, ticker = '') => useConsulta(() => painelApi.ganhos(ticker), `${ticker}|${versao}`)
export const usePrecos = (ticker: string, periodo: PeriodoEvolucao) => useConsulta(() => painelApi.precos(ticker, periodo), `${ticker}|${periodo}`)
export const useMeuDia = () => useConsulta(painelApi.meuDia)
export const useNoticias = () => useConsulta(painelApi.noticias)
/** Se não vier, as calculadoras funcionam com o que a pessoa digitar. */
export const useFocus = () => useConsulta(painelApi.focus)
export const useTaxas = () => useConsulta(painelApi.taxas).dados
