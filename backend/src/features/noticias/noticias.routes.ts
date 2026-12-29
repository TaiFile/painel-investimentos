import { Router } from 'express'
import type { Fontes } from '../../infrastructure/fontes-externas.ts'
import { listarNoticias } from './noticias.service.ts'

export function rotasNoticias(fontes: Fontes) {
  const r = Router()
  r.get('/noticias', async (_req, res) => { res.json(await listarNoticias(fontes)) })
  return r
}
