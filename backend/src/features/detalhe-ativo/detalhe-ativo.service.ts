import type { Classe } from '../../common/campos.ts'
import { ErroDePedido } from '../../common/erros.ts'
import type { Consulta } from '../../infrastructure/banco.ts'

/** Histórico de um ativo, mesmo que ele já tenha saído da carteira. */
export async function verAtivo(c: Consulta, ticker: string) {
  const ativo = (await c.query<{ ticker: string; nome: string; classe: Classe }>(
    'SELECT ticker, nome, classe FROM ativos WHERE ticker = $1', [ticker])).rows[0]
  if (!ativo) throw new ErroDePedido(`${ticker} não está no painel.`)
  return {
    ...ativo,
    precos: (await c.query('SELECT data, centavos / 100.0 AS preco FROM cotacoes WHERE ticker = $1 ORDER BY data', [ticker])).rows,
    operacoes: (await c.query(
      `SELECT id, data, ticker, tipo, quantidade, centavos / 100.0 AS valor
       FROM operacoes WHERE ticker = $1 ORDER BY data DESC, id DESC`, [ticker])).rows,
    proventos: (await c.query(
      `SELECT id, data, ticker, tipo, centavos / 100.0 AS valor
       FROM proventos WHERE ticker = $1 ORDER BY data DESC, id DESC`, [ticker])).rows,
  }
}
