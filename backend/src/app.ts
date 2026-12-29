import express from 'express'
import { apenasLocal, tratarErros } from './common/http.ts'
import { rotasCarteira } from './features/carteira/carteira.routes.ts'
import { rotasDetalheAtivo } from './features/detalhe-ativo/detalhe-ativo.routes.ts'
import { rotasFechamentos } from './features/fechamentos/fechamentos.routes.ts'
import { rotasImportacaoB3 } from './features/importacao-b3/importacao-b3.routes.ts'
import { rotasIndices } from './features/indices/indices.routes.ts'
import { rotasMetas } from './features/metas/metas.routes.ts'
import { rotasNoticias } from './features/noticias/noticias.routes.ts'
import { rotasOperacoes } from './features/operacoes/operacoes.routes.ts'
import { rotasProventos } from './features/proventos/proventos.routes.ts'
import type { Banco } from './infrastructure/banco.ts'
import { type Baixar, criarFontes } from './infrastructure/fontes-externas.ts'

export function criarApp(db: Banco, baixar?: Baixar) {
  const fontes = criarFontes(db, baixar)
  const app = express()
  app.disable('x-powered-by')
  app.use(apenasLocal)
  app.get('/api/saude', async (_req, res) => { await db.query('SELECT 1'); res.json({ ok: true }) })
  app.use('/api', rotasImportacaoB3(db)) // antes do JSON: recebe arquivo
  app.use(express.json({ limit: '200kb' }))
  app.use('/api', rotasCarteira(db), rotasOperacoes(db), rotasProventos(db), rotasFechamentos(db),
    rotasDetalheAtivo(db), rotasMetas(db), rotasIndices(db, fontes), rotasNoticias(fontes))
  app.use((_req, res) => { res.status(404).json({ erro: 'Endereço não encontrado.' }) })
  app.use(tratarErros)
  return app
}
