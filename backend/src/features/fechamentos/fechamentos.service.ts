import { paraCentavos } from '../../common/dinheiro.ts'
import { type Banco, type Consulta, transacao } from '../../infrastructure/banco.ts'
import { garantirAtivo } from '../ativos/ativos.ts'
import type { NovoFechamento } from './fechamentos.schema.ts'

/**
 * Grava o relatório de um dia. Repetir a data substitui o que havia nela.
 * Para usar dentro de uma transação já aberta.
 */
export async function gravarFechamento(c: Consulta, f: NovoFechamento): Promise<void> {
  await c.query('DELETE FROM fechamentos WHERE data = $1', [f.data])
  await c.query('INSERT INTO fechamentos (data, ibovespa_pct, resumo) VALUES ($1, $2, $3)',
    [f.data, f.ibovespaPct ?? null, f.resumo ?? null])
  for (const q of f.cotacoes) {
    await garantirAtivo(c, q.ticker)
    await c.query('INSERT INTO cotacoes (data, ticker, centavos, centavos_anterior) VALUES ($1, $2, $3, $4)',
      [f.data, q.ticker, paraCentavos(q.preco), q.precoAnterior ? paraCentavos(q.precoAnterior) : null])
  }
}

export function registrarFechamento(db: Banco, f: NovoFechamento): Promise<void> {
  return transacao(db, c => gravarFechamento(c, f))
}
