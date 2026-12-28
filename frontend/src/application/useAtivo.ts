import { useEffect, useState } from 'react'
import type { DetalheAtivo } from '../domain/modelos.ts'
import { painelApi } from '../infrastructure/painel.api.ts'

export function useAtivo(ticker: string, versao: number) {
  const [ativo, setAtivo] = useState<DetalheAtivo | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  useEffect(() => {
    let atual = true
    painelApi.ativo(ticker)
      .then(a => { if (atual) { setAtivo(a); setErro(null) } })
      .catch((e: Error) => { if (atual) setErro(e.message) })
    return () => { atual = false }
  }, [ticker, versao])
  return { ativo: ativo?.ticker === ticker ? ativo : null, erro }
}
