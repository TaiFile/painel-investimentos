import { readdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { type Banco, transacao } from './banco.ts'

const PASTA = resolve(import.meta.dirname, '../../migrations')

/** Aplica, em ordem, os arquivos de migrations/ que ainda não rodaram. */
export async function migrar(db: Banco) {
  await transacao(db, async c => {
    await c.query('CREATE TABLE IF NOT EXISTS migracoes (arquivo TEXT PRIMARY KEY, em TIMESTAMPTZ NOT NULL DEFAULT now())')
    const feitas = new Set((await c.query<{ arquivo: string }>('SELECT arquivo FROM migracoes')).rows.map(l => l.arquivo))
    for (const arquivo of (await readdir(PASTA)).filter(a => a.endsWith('.sql')).sort()) {
      if (feitas.has(arquivo)) continue
      await c.query(await readFile(resolve(PASTA, arquivo), 'utf8'))
      await c.query('INSERT INTO migracoes (arquivo) VALUES ($1)', [arquivo])
      console.error(`Migração aplicada: ${arquivo}`)
    }
  })
}
