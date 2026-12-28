import { useCallback, useEffect, useState } from 'react'
import type { Meta, Operacao, Painel, Provento } from '../domain/modelos.ts'
import { painelApi } from '../infrastructure/painel.api.ts'

interface Dados { painel: Painel; operacoes: Operacao[]; proventos: Provento[]; metas: Meta[] }

/** Carrega tudo que as páginas usam e recarrega depois de cada mudança. */
export function usePainel() {
  const [dados, setDados] = useState<Dados | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [data, setData] = useState<string>()
  const [versao, setVersao] = useState(0)
  const recarregar = useCallback(() => setVersao(v => v + 1), [])

  useEffect(() => {
    let atual = true
    Promise.all([painelApi.painel(data), painelApi.operacoes(), painelApi.proventos(), painelApi.metas()])
      .then(([painel, operacoes, proventos, metas]) => {
        if (atual) { setDados({ painel, operacoes, proventos, metas }); setErro(null) }
      })
      .catch((e: Error) => { if (atual) setErro(e.message) })
    return () => { atual = false }
  }, [data, versao])

  // Se o Claude gravou algo enquanto a aba estava em segundo plano, mostra ao voltar.
  useEffect(() => {
    window.addEventListener('focus', recarregar)
    return () => window.removeEventListener('focus', recarregar)
  }, [recarregar])

  const comRecarga = <A extends unknown[], R>(fn: (...a: A) => Promise<R>) => async (...a: A) => {
    const r = await fn(...a)
    recarregar()
    return r
  }

  const datas = dados?.painel.datas ?? []
  const indice = dados?.painel.data ? datas.indexOf(dados.painel.data) : -1
  return {
    dados, erro, versao, recarregar,
    diaAnterior: indice > 0 ? datas[indice - 1] : null,
    proximoDia: indice >= 0 && indice < datas.length - 1 ? datas[indice + 1] : null,
    // Sem data fixa no último dia, para acompanhar os próximos relatórios.
    verDia: (d: string) => setData(d === datas.at(-1) ? undefined : d),
    acoes: {
      registrarOperacao: comRecarga(painelApi.registrarOperacao),
      excluirOperacao: comRecarga(painelApi.excluirOperacao),
      registrarProvento: comRecarga(painelApi.registrarProvento),
      excluirProvento: comRecarga(painelApi.excluirProvento),
      criarMeta: comRecarga(painelApi.criarMeta),
      excluirMeta: comRecarga(painelApi.excluirMeta),
      importarB3: comRecarga(painelApi.importarB3),
    },
  }
}
export type Acoes = ReturnType<typeof usePainel>['acoes']
