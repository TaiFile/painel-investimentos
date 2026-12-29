import { useSyncExternalStore } from 'react'

// Rota no #, para funcionar em qualquer servidor de arquivos.
const assinar = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }
export function useRota() {
  const hash = useSyncExternalStore(assinar, () => location.hash)
  const [pagina = '', parametro = ''] = hash.replace(/^#\/?/, '').split('/')
  return { pagina, parametro: /^[A-Za-z0-9-]+$/.test(parametro) ? parametro : '' }
}
