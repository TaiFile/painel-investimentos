import { Router } from 'express'
import { parametroId } from '../../common/campos.ts'
import type { Banco } from '../../infrastructure/banco.ts'
import { novaMeta } from './metas.schema.ts'
import { criarMeta, excluirMeta, listarMetas } from './metas.service.ts'

export function rotasMetas(db: Banco) {
  const r = Router()
  r.get('/metas', async (_req, res) => { res.json(await listarMetas(db)) })
  r.post('/metas', async (req, res) => { res.status(201).json({ id: await criarMeta(db, novaMeta.parse(req.body)) }) })
  r.delete('/metas/:id', async (req, res) => {
    await excluirMeta(db, parametroId.parse(req.params).id)
    res.status(204).end()
  })
  return r
}
