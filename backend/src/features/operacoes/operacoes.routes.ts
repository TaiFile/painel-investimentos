import { Router } from 'express'
import { parametroId } from '../../common/campos.ts'
import type { Banco } from '../../infrastructure/banco.ts'
import { novaOperacao } from './operacoes.schema.ts'
import { excluirOperacao, listarOperacoes, registrarOperacao } from './operacoes.service.ts'

export function rotasOperacoes(db: Banco) {
  const r = Router()
  r.get('/operacoes', async (_req, res) => { res.json(await listarOperacoes(db)) })
  r.post('/operacoes', async (req, res) => {
    res.status(201).json({ id: await registrarOperacao(db, novaOperacao.parse(req.body)) })
  })
  r.delete('/operacoes/:id', async (req, res) => {
    await excluirOperacao(db, parametroId.parse(req.params).id)
    res.status(204).end()
  })
  return r
}
