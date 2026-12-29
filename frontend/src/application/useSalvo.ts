import { useEffect, useState } from 'react'
import { preferencias } from '../infrastructure/preferencias.ts'

/**
 * Estado que continua depois de trocar de página ou fechar o navegador.
 * `serve` recusa o que foi gravado em outro formato, por exemplo por uma versão antiga.
 */
export function useSalvo<T>(chave: string, padrao: T, serve: (v: any) => boolean) {
  const [valor, setValor] = useState<T>(() => {
    const lido = preferencias.lerDados(chave)
    return lido != null && serve(lido) ? (lido as T) : padrao
  })
  useEffect(() => preferencias.gravarDados(chave, valor), [chave, valor])
  return [valor, setValor] as const
}
export const textoOuNada = (v: unknown) => v === null || typeof v === 'string'
