import { useCallback, useEffect, useState } from 'react'
import type { Operacao, Painel, Provento } from '../domain/modelos.ts'
import { painelApi } from '../infrastructure/painel.api.ts'

const DE_QUANTO_EM_QUANTO = 5 * 60_000

interface Dados { painel: Painel; operacoes: Operacao[]; proventos: Provento[] }

/** Carrega tudo que as páginas usam e recarrega depois de cada mudança. */
export function usePainel() {
  const [dados, setDados] = useState<Dados | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [data, setData] = useState<string>()
  const [versao, setVersao] = useState(0)
  const recarregar = useCallback(() => setVersao(v => v + 1), [])

  useEffect(() => {
    let atual = true
    Promise.all([painelApi.painel(data), painelApi.operacoes(), painelApi.proventos()])
      .then(([painel, operacoes, proventos]) => {
        if (atual) { setDados({ painel, operacoes, proventos }); setErro(null) }
      })
      .catch((e: Error) => { if (atual) setErro(e.message) })
    return () => { atual = false }
  }, [data, versao])

  // O backend se atualiza sozinho. A tela acompanha: ao voltar para a aba e, com ela aberta, de tempos em tempos.
  useEffect(() => {
    const relogio = setInterval(() => { if (!document.hidden) recarregar() }, DE_QUANTO_EM_QUANTO)
    window.addEventListener('focus', recarregar)
    return () => { clearInterval(relogio); window.removeEventListener('focus', recarregar) }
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
      corrigirCofrinho: comRecarga(painelApi.corrigirCofrinho),
      escolherInvestimento: comRecarga(painelApi.escolherInvestimento),
      importarB3: comRecarga(painelApi.importarB3),
    },
  }
}
export type Acoes = ReturnType<typeof usePainel>['acoes']
