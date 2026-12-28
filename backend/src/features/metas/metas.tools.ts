import { z } from 'zod'
import { type RegistrarFerramentas, responder } from '../../common/mcp.ts'
import { novaMeta } from './metas.schema.ts'
import { criarMeta, excluirMeta, listarMetas } from './metas.service.ts'

export const ferramentasMetas: RegistrarFerramentas = (s, db) => {
  s.registerTool('listar_metas', {
    description: 'Lista as metas de valor da carteira.',
    annotations: { readOnlyHint: true },
  }, () => responder(() => listarMetas(db)))

  s.registerTool('criar_meta', {
    description: 'Cria uma meta de valor que a pessoa pediu.',
    inputSchema: novaMeta.shape,
    annotations: { destructiveHint: false },
  }, m => responder(async () => ({ id: await criarMeta(db, m) })))

  s.registerTool('excluir_meta', {
    description: 'Apaga uma meta. Confirme com a pessoa antes.',
    inputSchema: { id: z.number().int().positive() },
    annotations: { destructiveHint: true },
  }, ({ id }) => responder(async () => { await excluirMeta(db, id); return { excluida: id } }))
}
