import { Router } from 'express'
import { parametroId } from '../../common/campos.ts'
import type { Banco } from '../../infrastructure/banco.ts'
import { novoProvento } from './proventos.schema.ts'
import { excluirProvento, listarProventos, registrarProvento } from './proventos.service.ts'

export function rotasProventos(db: Banco) {
  const r = Router()
  r.get('/proventos', async (_req, res) => { res.json(await listarProventos(db)) })
  r.post('/proventos', async (req, res) => {
    res.status(201).json({ id: await registrarProvento(db, novoProvento.parse(req.body)) })
  })
  r.delete('/proventos/:id', async (req, res) => {
    await excluirProvento(db, parametroId.parse(req.params).id)
    res.status(204).end()
  })
  return r
}
