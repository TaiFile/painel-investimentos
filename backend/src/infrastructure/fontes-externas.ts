import type { Banco } from './banco.ts'

export type Baixar = (url: string) => Promise<string>

/** Os endereços são fixos no código. Nada que a pessoa digita vira endereço. */
export const baixarDaInternet: Baixar = async url => {
  const r = await fetch(url, {
    signal: AbortSignal.timeout(10_000),
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; painel-investimentos)', Accept: '*/*' },
  })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.text()
}

export interface Guardado<T> { dados: T; atualizadoEm: string; /** A fonte falhou agora; estes dados são da última vez que deu certo. */ antigo: boolean }
interface Pedido<T> { chave: string; validadeMin: number; carregar: (anterior?: T) => Promise<T> }

const MINUTO = 60_000
const ESPERA_APOS_FALHA = 2 * MINUTO

/** Guarda no Postgres o que vem de fora. Se a fonte cair, devolve o último resultado bom. */
export function criarFontes(db: Banco, baixar: Baixar = baixarDaInternet) {
  const emAndamento = new Map<string, Promise<Guardado<unknown> | null>>()
  const falhouEm = new Map<string, number>()

  async function buscar<T>({ chave, validadeMin, carregar }: Pedido<T>): Promise<Guardado<T> | null> {
    const linha = (await db.query<{ dados: T; atualizado_em: Date }>('SELECT dados, atualizado_em FROM cache_externo WHERE chave = $1', [chave])).rows[0]
    const guardado = (antigo: boolean) => (linha ? { dados: linha.dados, atualizadoEm: linha.atualizado_em.toISOString(), antigo } : null)
    if (linha && Date.now() - linha.atualizado_em.getTime() < validadeMin * MINUTO) return guardado(false)
    if (Date.now() - (falhouEm.get(chave) ?? 0) < ESPERA_APOS_FALHA) return guardado(true)
    try {
      const dados = await carregar(linha?.dados)
      const r = await db.query<{ atualizado_em: Date }>(
        `INSERT INTO cache_externo (chave, dados) VALUES ($1, $2)
         ON CONFLICT (chave) DO UPDATE SET dados = EXCLUDED.dados, atualizado_em = now() RETURNING atualizado_em`,
        [chave, JSON.stringify(dados)])
      falhouEm.delete(chave)
      return { dados, atualizadoEm: r.rows[0].atualizado_em.toISOString(), antigo: false }
    } catch (e) {
      falhouEm.set(chave, Date.now())
      console.error(`Fonte externa ${chave}: ${(e as Error).message}`)
      return guardado(true)
    }
  }

  return {
    baixar,
    /** null quando a fonte falhou e nunca respondeu antes. Pedidos iguais ao mesmo tempo viram um só. */
    comCache<T>(pedido: Pedido<T>): Promise<Guardado<T> | null> {
      let p = emAndamento.get(pedido.chave)
      if (!p) {
        p = buscar(pedido).finally(() => emAndamento.delete(pedido.chave))
        emAndamento.set(pedido.chave, p)
      }
      return p as Promise<Guardado<T> | null>
    },
  }
}
export type Fontes = ReturnType<typeof criarFontes>
