import { z } from 'zod'
import { data, dinheiro, ticker } from '../../common/campos.ts'

export const novoProvento = z.object({
  data: data.describe('Data do pagamento, AAAA-MM-DD'),
  ticker,
  tipo: z.enum(['Rendimento', 'Dividendo', 'Juros sobre capital próprio']),
  valor: dinheiro.describe('Total recebido, em reais'),
})
export type NovoProvento = z.infer<typeof novoProvento>
