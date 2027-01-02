import { painelApi } from '../infrastructure/painel.api.ts'
import { useConsulta } from './useConsulta.ts'

/** `mes`: AAAA-MM, ou vazio para o atual. */
export function useGastos(mes: string, versao: number) {
  const { dados, erro, repetir } = useConsulta(() => painelApi.gastos(mes), `${mes}|${versao}`)
  const eReler = async (feito: Promise<void>) => { await feito; repetir() }
  return {
    dados, erro,
    escolherCategoria: (lancamento: string, categoria: string) => eReler(painelApi.escolherCategoria(lancamento, categoria)),
    limitar: (categoria: string, valor: number | null) => eReler(painelApi.limitarGasto(categoria, valor)),
  }
}
