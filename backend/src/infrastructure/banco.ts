import pg from 'pg'

export type Banco = pg.Pool
/** Aceita tanto o pool quanto a conexão de uma transação. */
export type Consulta = Pick<pg.PoolClient, 'query'>

const { DATE, INT8, NUMERIC } = pg.types.builtins
const types = {
  getTypeParser(id: number, formato?: 'text' | 'binary') {
    if (id === DATE) return (v: string) => v // mantém AAAA-MM-DD, sem fuso
    if (id === INT8 || id === NUMERIC) return Number
    return pg.types.getTypeParser(id, formato as 'text')
  },
} as pg.CustomTypesConfig

export function abrirBanco(connectionString = process.env.DATABASE_URL, opcoes: pg.PoolConfig = {}): Banco {
  if (!connectionString) throw new Error('Defina DATABASE_URL. Veja o .env.example.')
  const pool = new pg.Pool({ connectionString, types, max: 5, ...opcoes })
  pool.on('error', e => console.error('Conexão com o banco perdida:', e.message))
  return pool
}

/** Escritas passam uma por vez, para duas vendas simultâneas não furarem o saldo. */
export async function transacao<T>(db: Banco, fn: (c: Consulta) => Promise<T>): Promise<T> {
  const c = await db.connect()
  try {
    await c.query('BEGIN')
    await c.query("SELECT pg_advisory_xact_lock(hashtext('painel:escrita'))")
    const r = await fn(c)
    await c.query('COMMIT')
    return r
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {})
    throw e
  } finally {
    c.release()
  }
}
