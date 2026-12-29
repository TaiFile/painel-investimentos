import type { PeriodoIndices } from '../domain/modelos.ts'
import { painelApi } from '../infrastructure/painel.api.ts'
import { useConsulta } from './useConsulta.ts'

export const useIndices = (periodo: PeriodoIndices) => useConsulta(() => painelApi.indices(periodo), periodo)
export const useNoticias = () => useConsulta(painelApi.noticias)
/** Se não vier, as calculadoras funcionam com o que a pessoa digitar. */
export const useTaxas = () => useConsulta(painelApi.taxas).dados
