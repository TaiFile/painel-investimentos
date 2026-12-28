import type { Classe } from '../../common/campos.ts'
import type { Consulta } from '../../infrastructure/banco.ts'
import type { Resumo } from '../fechamentos/fechamentos.schema.ts'
import type { LinhaOperacao } from './saldos.ts'

export interface LinhaCotacao { data: string; ticker: string; centavos: number; centavos_anterior: number | null }
export interface Dados {
  ativos: { ticker: string; nome: string; classe: Classe }[]
  operacoes: LinhaOperacao[]
  proventos: { data: string; centavos: number }[]
  fechamentos: { data: string; ibovespa_pct: number | null; resumo: Resumo | null }[]
  cotacoes: LinhaCotacao[]
}

/** No mesmo dia, compras entram antes das vendas. */
export async function lerOperacoes(c: Consulta) {
  return (await c.query<LinhaOperacao>(
    'SELECT data, ticker, tipo, quantidade, centavos FROM operacoes ORDER BY data, tipo, id')).rows
}

export async function lerDados(c: Consulta): Promise<Dados> {
  return {
    ativos: (await c.query('SELECT ticker, nome, classe FROM ativos')).rows,
    operacoes: await lerOperacoes(c),
    proventos: (await c.query('SELECT data, centavos FROM proventos')).rows,
    fechamentos: (await c.query('SELECT data, ibovespa_pct, resumo FROM fechamentos ORDER BY data')).rows,
    cotacoes: (await c.query('SELECT data, ticker, centavos, centavos_anterior FROM cotacoes ORDER BY data')).rows,
  }
}
