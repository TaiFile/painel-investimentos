import { paraCentavos } from '../../common/dinheiro.ts'
import { ErroDePedido } from '../../common/erros.ts'
import { type Banco, type Consulta, transacao } from '../../infrastructure/banco.ts'
import { garantirAtivo } from '../ativos/ativos.ts'
import type { NovoProvento } from './proventos.schema.ts'

export async function listarProventos(c: Consulta) {
  return (await c.query(
    'SELECT id, data, ticker, tipo, centavos / 100.0 AS valor FROM proventos ORDER BY data DESC, id DESC')).rows
}

export async function excluirProvento(c: Consulta, id: number) {
  const r = await c.query('DELETE FROM proventos WHERE id = $1', [id])
  if (r.rowCount === 0) throw new ErroDePedido(`Não existe o provento nº ${id}.`)
}

/** Para usar dentro de uma transação já aberta. */
export async function gravarProvento(c: Consulta, p: NovoProvento): Promise<number> {
  const centavos = paraCentavos(p.valor)
  const igual = await c.query('SELECT 1 FROM proventos WHERE data = $1 AND ticker = $2 AND tipo = $3 AND centavos = $4',
    [p.data, p.ticker, p.tipo, centavos])
  if (igual.rowCount) throw new ErroDePedido('Este provento já está registrado.')
  await garantirAtivo(c, p.ticker)
  const r = await c.query<{ id: number }>(
    'INSERT INTO proventos (data, ticker, tipo, centavos) VALUES ($1, $2, $3, $4) RETURNING id',
    [p.data, p.ticker, p.tipo, centavos])
  return r.rows[0].id
}

export function registrarProvento(db: Banco, p: NovoProvento): Promise<number> {
  return transacao(db, c => gravarProvento(c, p))
}
