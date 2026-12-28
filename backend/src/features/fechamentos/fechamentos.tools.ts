import { type RegistrarFerramentas, responder } from '../../common/mcp.ts'
import { verPainel } from '../carteira/carteira.service.ts'
import { novoFechamento } from './fechamentos.schema.ts'
import { registrarFechamento } from './fechamentos.service.ts'

export const ferramentasFechamentos: RegistrarFerramentas = (s, db) => {
  s.registerTool('registrar_fechamento', {
    description: 'Grava preços e resumo de um pregão. Chame ver_carteira antes, para saber quais ativos precisam de preço. '
      + 'Use somente preços de fechamento com data confirmada; nunca estime. Repetir a data substitui o relatório daquele dia.',
    inputSchema: novoFechamento.shape,
    annotations: { idempotentHint: true, destructiveHint: true },
  }, f => responder(async () => {
    await registrarFechamento(db, f)
    const { historico: _h, ...painel } = await verPainel(db, f.data)
    return painel
  }))
}
