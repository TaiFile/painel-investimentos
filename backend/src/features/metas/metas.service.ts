import { paraCentavos } from '../../common/dinheiro.ts'
import { ErroDePedido } from '../../common/erros.ts'
import type { Consulta } from '../../infrastructure/banco.ts'
import type { NovaMeta } from './metas.schema.ts'

export async function listarMetas(c: Consulta) {
  return (await c.query(
    'SELECT id, nome, centavos_alvo / 100.0 AS "valorAlvo", prazo FROM metas ORDER BY centavos_alvo, id')).rows
}

export async function criarMeta(c: Consulta, m: NovaMeta): Promise<number> {
  const r = await c.query<{ id: number }>(
    'INSERT INTO metas (nome, centavos_alvo, prazo) VALUES ($1, $2, $3) RETURNING id',
    [m.nome, paraCentavos(m.valorAlvo), m.prazo ?? null])
  return r.rows[0].id
}

export async function excluirMeta(c: Consulta, id: number) {
  const r = await c.query('DELETE FROM metas WHERE id = $1', [id])
  if (r.rowCount === 0) throw new ErroDePedido(`Não existe a meta nº ${id}.`)
}
