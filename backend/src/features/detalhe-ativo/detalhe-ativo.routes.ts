import { Router } from 'express'
import { z } from 'zod'
import { ticker } from '../../common/campos.ts'
import type { Banco } from '../../infrastructure/banco.ts'
import { verAtivo } from './detalhe-ativo.service.ts'

const parametros = z.object({ ticker })

export function rotasDetalheAtivo(db: Banco) {
  const r = Router()
  r.get('/ativos/:ticker', async (req, res) => { res.json(await verAtivo(db, parametros.parse(req.params).ticker)) })
  return r
}
