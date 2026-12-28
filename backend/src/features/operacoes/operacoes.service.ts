import { paraCentavos } from '../../common/dinheiro.ts'
import { ErroDePedido } from '../../common/erros.ts'
import { type Banco, type Consulta, transacao } from '../../infrastructure/banco.ts'
import { garantirAtivo } from '../ativos/ativos.ts'
import { conferirSaldos } from '../carteira/carteira.service.ts'
import type { NovaOperacao } from './operacoes.schema.ts'

export async function listarOperacoes(c: Consulta) {
  return (await c.query(
    `SELECT id, data, ticker, tipo, quantidade, centavos / 100.0 AS valor
     FROM operacoes ORDER BY data DESC, id DESC`)).rows
}

/** Para usar dentro de uma transação já aberta. */
export async function gravarOperacao(c: Consulta, op: NovaOperacao): Promise<number> {
  const centavos = paraCentavos(op.quantidade * op.precoUnitario)
  const igual = (await c.query<{ id: number }>(
    `SELECT id FROM operacoes WHERE data = $1 AND ticker = $2 AND tipo = $3 AND quantidade = $4 AND centavos = $5`,
    [op.data, op.ticker, op.tipo, op.quantidade, centavos])).rows[0]
  if (igual && !op.permitirRepetida) {
    throw new ErroDePedido(`Já existe um lançamento igual a este (nº ${igual.id}). Se foram duas operações, confirme a repetição.`)
  }
  await garantirAtivo(c, op.ticker, op.nome, op.classe)
  const r = await c.query<{ id: number }>(
    'INSERT INTO operacoes (data, ticker, tipo, quantidade, centavos) VALUES ($1, $2, $3, $4, $5) RETURNING id',
    [op.data, op.ticker, op.tipo, op.quantidade, centavos])
  await conferirSaldos(c)
  return r.rows[0].id
}

export function registrarOperacao(db: Banco, op: NovaOperacao): Promise<number> {
  return transacao(db, c => gravarOperacao(c, op))
}

export function excluirOperacao(db: Banco, id: number): Promise<void> {
  return transacao(db, async c => {
    const r = await c.query('DELETE FROM operacoes WHERE id = $1', [id])
    if (r.rowCount === 0) throw new ErroDePedido(`Não existe a operação nº ${id}.`)
    await conferirSaldos(c)
  })
}
