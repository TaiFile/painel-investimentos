import { z } from 'zod'
import { type RegistrarFerramentas, responder } from '../../common/mcp.ts'
import { verPainel } from './carteira.service.ts'

export const ferramentasCarteira: RegistrarFerramentas = (s, db) => {
  s.registerTool('ver_carteira', {
    description: 'Mostra posições, preço médio, totais e o relatório gravado. Sem data, usa o mais recente.',
    inputSchema: { data: z.iso.date().optional() },
    annotations: { readOnlyHint: true },
  }, ({ data }) => responder(async () => {
    const { historico: _h, ...painel } = await verPainel(db, data)
    return painel
  }))
}
