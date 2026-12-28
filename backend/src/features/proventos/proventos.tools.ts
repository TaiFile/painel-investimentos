import { type RegistrarFerramentas, responder } from '../../common/mcp.ts'
import { novoProvento } from './proventos.schema.ts'
import { listarProventos, registrarProvento } from './proventos.service.ts'

export const ferramentasProventos: RegistrarFerramentas = (s, db) => {
  s.registerTool('listar_proventos', {
    description: 'Lista rendimentos, dividendos e JCP recebidos.',
    annotations: { readOnlyHint: true },
  }, () => responder(() => listarProventos(db)))

  s.registerTool('registrar_provento', {
    description: 'Registra um rendimento, dividendo ou JCP que já caiu na conta.',
    inputSchema: novoProvento.shape,
    annotations: { destructiveHint: false },
  }, p => responder(async () => ({ id: await registrarProvento(db, p) })))
}
