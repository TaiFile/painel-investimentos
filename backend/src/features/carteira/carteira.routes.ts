import { Router } from 'express'
import { z } from 'zod'
import type { Banco } from '../../infrastructure/banco.ts'
import { verPainel } from './carteira.service.ts'

const filtro = z.object({ data: z.iso.date().optional() })

export function rotasCarteira(db: Banco) {
  const r = Router()
  r.get('/painel', async (req, res) => { res.json(await verPainel(db, filtro.parse(req.query).data)) })
  return r
}
