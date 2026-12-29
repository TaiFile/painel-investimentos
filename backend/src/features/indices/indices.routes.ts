import { Router } from 'express'
import { z } from 'zod'
import type { Banco } from '../../infrastructure/banco.ts'
import type { Fontes } from '../../infrastructure/fontes-externas.ts'
import { servicoIndices } from './indices.service.ts'

const consulta = z.object({ periodo: z.enum(['6m', '1a', '5a', '10a']).default('1a') })

export function rotasIndices(db: Banco, fontes: Fontes) {
  const r = Router()
  const indices = servicoIndices(db, fontes)
  r.get('/indices', async (req, res) => { res.json(await indices.listar(consulta.parse(req.query).periodo)) })
  r.get('/taxas', async (_req, res) => { res.json(await indices.taxas()) })
  return r
}
