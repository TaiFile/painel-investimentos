import { Router } from 'express'
import type { Banco } from '../../infrastructure/banco.ts'
import { novoFechamento } from './fechamentos.schema.ts'
import { registrarFechamento } from './fechamentos.service.ts'

export function rotasFechamentos(db: Banco) {
  const r = Router()
  r.post('/fechamentos', async (req, res) => {
    const f = novoFechamento.parse(req.body)
    await registrarFechamento(db, f)
    res.status(201).json({ data: f.data })
  })
  return r
}
