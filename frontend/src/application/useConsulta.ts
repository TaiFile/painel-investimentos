import { useCallback, useEffect, useState } from 'react'

/** Busca ao abrir e quando `chave` muda. Enquanto busca de novo, mantém o que já estava na tela. */
export function useConsulta<T>(buscar: () => Promise<T>, chave = '') {
  const [dados, setDados] = useState<T | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [vez, setVez] = useState(0)
  useEffect(() => {
    let atual = true
    setCarregando(true)
    buscar()
      .then(d => { if (atual) { setDados(d); setErro(null) } })
      .catch((e: Error) => { if (atual) setErro(e.message) })
      .finally(() => { if (atual) setCarregando(false) })
    return () => { atual = false }
    // `buscar` é recriada a cada desenho; quem decide é a chave.
  }, [chave, vez])
  return { dados, erro, carregando, repetir: useCallback(() => setVez(v => v + 1), []) }
}
