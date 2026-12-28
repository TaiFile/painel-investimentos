import express, { Router } from 'express'
import lerExcel from 'read-excel-file/node'
import { ErroDePedido } from '../../common/erros.ts'
import type { Banco } from '../../infrastructure/banco.ts'
import { importarMovimentacao } from './importacao-b3.service.ts'

/** Recebe o .xlsx puro no corpo do pedido. O arquivo não é guardado. */
export function rotasImportacaoB3(db: Banco) {
  const r = Router()
  r.post('/importacao-b3', express.raw({ type: () => true, limit: '10mb' }), async (req, res) => {
    let planilhas
    try {
      planilhas = await lerExcel(req.body as Buffer)
    } catch {
      throw new ErroDePedido('Não consegui abrir o arquivo. Baixe o extrato da B3 em Excel (.xlsx).')
    }
    res.json(await importarMovimentacao(db, planilhas[0].data as unknown[][]))
  })
  return r
}
