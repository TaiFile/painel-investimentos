import { randomBytes } from 'node:crypto'
import { onTestFinished } from 'vitest'
import { abrirBanco } from '../../src/infrastructure/banco.ts'
import { migrar } from '../../src/infrastructure/migrar.ts'

/** Cada teste usa um schema próprio, apagado no fim. Seus dados não são tocados. */
export async function bancoDeTeste() {
  const schema = `teste_${randomBytes(6).toString('hex')}`
  const admin = abrirBanco()
  await admin.query(`CREATE SCHEMA ${schema}`)
  const url = new URL(process.env.DATABASE_URL!)
  url.searchParams.set('options', `-c search_path=${schema}`)
  const db = abrirBanco(url.href)
  onTestFinished(async () => {
    await db.end()
    await admin.query(`DROP SCHEMA ${schema} CASCADE`)
    await admin.end()
  })
  await migrar(db)
  return db
}
