import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import type { Banco } from '../infrastructure/banco.ts'
import { ErroDePedido } from './erros.ts'

export type RegistrarFerramentas = (servidor: McpServer, db: Banco) => void

export async function responder(fn: () => Promise<unknown>) {
  try {
    return { content: [{ type: 'text' as const, text: JSON.stringify(await fn(), null, 2) }] }
  } catch (e) {
    if (!(e instanceof ErroDePedido)) console.error(e)
    const text = e instanceof ErroDePedido ? e.message : 'Falha interna ao acessar o painel.'
    return { isError: true, content: [{ type: 'text' as const, text }] }
  }
}
