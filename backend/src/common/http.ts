import type { NextFunction, Request, Response } from 'express'
import { ZodError } from 'zod'
import { ErroDePedido } from './erros.ts'

const ehLocal = (host = '') => /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)

/**
 * Ainda não há login. Só aceita acesso feito neste computador e recusa pedidos
 * que outro site tente disparar pelo navegador. Troque por autenticação antes do deploy.
 */
export function apenasLocal(req: Request, res: Response, next: NextFunction) {
  const origem = req.headers.origin
  if (!ehLocal(req.headers.host) || (origem && !ehLocal(origem.replace(/^https?:\/\//, '')))) {
    res.status(403).json({ erro: 'Acesso permitido apenas neste computador.' })
    return
  }
  next()
}

export function tratarErros(e: unknown, _req: Request, res: Response, _next: NextFunction) {
  const status = (e as { status?: number }).status
  if (e instanceof ZodError) {
    res.status(400).json({ erro: e.issues.map(i => `${i.path.join('.') || 'dados'}: ${i.message}`).join(' ') })
  } else if (e instanceof ErroDePedido) {
    res.status(400).json({ erro: e.message })
  } else if (status === 413) {
    res.status(413).json({ erro: 'O arquivo é grande demais.' })
  } else if (e instanceof SyntaxError) {
    res.status(400).json({ erro: 'O corpo do pedido não é um JSON válido.' })
  } else {
    console.error(e)
    res.status(500).json({ erro: 'Algo falhou no servidor. Veja os logs do backend.' })
  }
}
