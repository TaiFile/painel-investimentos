import { z } from 'zod'
import { type RegistrarFerramentas, responder } from '../../common/mcp.ts'
import { novaOperacao } from './operacoes.schema.ts'
import { excluirOperacao, listarOperacoes, registrarOperacao } from './operacoes.service.ts'

export const ferramentasOperacoes: RegistrarFerramentas = (s, db) => {
  s.registerTool('listar_operacoes', {
    description: 'Lista compras e vendas, com o número de cada uma.',
    annotations: { readOnlyHint: true },
  }, () => responder(() => listarOperacoes(db)))

  s.registerTool('registrar_operacao', {
    description: 'Registra uma compra ou venda que a pessoa informou. Não executa nada na corretora.',
    inputSchema: novaOperacao.shape,
    annotations: { destructiveHint: false },
  }, op => responder(async () => ({ id: await registrarOperacao(db, op) })))

  s.registerTool('excluir_operacao', {
    description: 'Apaga uma compra ou venda lançada por engano. Confirme com a pessoa antes.',
    inputSchema: { id: z.number().int().positive() },
    annotations: { destructiveHint: true },
  }, ({ id }) => responder(async () => { await excluirOperacao(db, id); return { excluida: id } }))
}
