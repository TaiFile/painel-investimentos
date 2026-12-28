const SEM_RESPOSTA = 'O servidor do painel não respondeu. Confira se o backend está rodando.'

export async function pedir<T>(caminho: string, opcoes?: RequestInit): Promise<T> {
  let r: Response
  try {
    r = await fetch(`/api${caminho}`, opcoes)
  } catch {
    throw new Error(SEM_RESPOSTA)
  }
  if (r.status === 204) return undefined as T
  const corpo = await r.json().catch(() => null)
  if (!r.ok) throw new Error(corpo?.erro ?? SEM_RESPOSTA)
  return corpo as T
}
