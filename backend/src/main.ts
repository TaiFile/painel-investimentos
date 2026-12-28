import { criarApp } from './app.ts'
import { aplicarSeed } from './features/seed/seed.service.ts'
import { abrirBanco } from './infrastructure/banco.ts'
import { migrar } from './infrastructure/migrar.ts'

const db = abrirBanco()
await migrar(db)
console.log(await aplicarSeed(db, process.env.SEED))

const porta = Number(process.env.PORTA ?? 3333)
const servidor = criarApp(db).listen(porta, process.env.HOST ?? '127.0.0.1', erro => {
  if (erro) { console.error(erro.message); process.exit(1) }
  console.log(`API em http://localhost:${porta}/api`)
})

for (const sinal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(sinal, () => servidor.close(() => { void db.end().then(() => process.exit(0)) }))
}
