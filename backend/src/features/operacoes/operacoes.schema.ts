import { z } from 'zod'
import { classe, data, dinheiro, ticker } from '../../common/campos.ts'

export const novaOperacao = z.object({
  data: data.describe('Data da operação, AAAA-MM-DD'),
  ticker: ticker.describe('Código na B3, como PETR4'),
  tipo: z.enum(['compra', 'venda']),
  quantidade: z.number().positive().max(1e9),
  precoUnitario: dinheiro.describe('Preço por unidade, em reais'),
  nome: z.string().trim().min(2).max(120).optional().describe('Obrigatório só para ativo que ainda não existe no painel'),
  classe: classe.optional(),
  permitirRepetida: z.boolean().optional().describe('Use true só se a pessoa confirmou que fez duas operações iguais'),
})
export type NovaOperacao = z.infer<typeof novaOperacao>
