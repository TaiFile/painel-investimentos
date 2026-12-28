import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { type Banco, transacao } from '../../infrastructure/banco.ts'
import { garantirAtivo } from '../ativos/ativos.ts'
import { gravarFechamento } from '../fechamentos/fechamentos.service.ts'
import { criarMeta } from '../metas/metas.service.ts'
import { gravarOperacao } from '../operacoes/operacoes.service.ts'
import { gravarProvento } from '../proventos/proventos.service.ts'
import { arquivoDeSeed } from './seed.schema.ts'

const PASTA = resolve(import.meta.dirname, '../../../seeds')
const porData = (a: { data: string }, b: { data: string }) => a.data.localeCompare(b.data)

/**
 * Carrega uma seed uma única vez, e só em banco vazio. Entra tudo ou nada:
 * se um item for inválido, nenhum é gravado. Devolve a frase que vai para o log.
 */
export async function aplicarSeed(db: Banco, arquivo?: string, pasta = PASTA): Promise<string> {
  if (!arquivo) return 'Seed: nenhuma configurada.'
  if (!/^[\w.-]+\.json$/.test(arquivo)) throw new Error(`SEED deve ser o nome de um .json da pasta seeds: ${arquivo}`)

  let texto: string
  try {
    texto = await readFile(resolve(pasta, arquivo), 'utf8')
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return `Seed: ${arquivo} não existe. O painel começa vazio.`
    throw e
  }
  const s = arquivoDeSeed.parse(JSON.parse(texto))

  return transacao(db, async c => {
    if ((await c.query('SELECT 1 FROM seeds_aplicadas WHERE arquivo = $1', [arquivo])).rowCount) return `Seed: ${arquivo} já foi aplicada antes.`
    if ((await c.query('SELECT 1 FROM ativos LIMIT 1')).rowCount) return 'Seed: o banco já tem dados. Nada foi alterado.'

    for (const a of s.ativos) await garantirAtivo(c, a.ticker, a.nome, a.classe)
    for (const o of [...s.operacoes].sort(porData)) await gravarOperacao(c, o)
    for (const p of s.proventos) await gravarProvento(c, p)
    for (const f of s.fechamentos) await gravarFechamento(c, f)
    for (const m of s.metas) await criarMeta(c, m)
    await c.query('INSERT INTO seeds_aplicadas (arquivo) VALUES ($1)', [arquivo])
    return `Seed: ${arquivo} aplicada (${s.operacoes.length} operações, ${s.fechamentos.length} fechamentos).`
  })
}
