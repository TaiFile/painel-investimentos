import { z } from 'zod'
import { dinheiro } from '../../common/campos.ts'

export const novaMeta = z.object({
  nome: z.string().trim().min(2, 'Dê um nome à meta.').max(60),
  valorAlvo: dinheiro.describe('Quanto a carteira de bolsa deve valer, em reais'),
  prazo: z.iso.date('Use a data no formato AAAA-MM-DD.').optional().describe('Data desejada, AAAA-MM-DD'),
})
export type NovaMeta = z.infer<typeof novaMeta>
