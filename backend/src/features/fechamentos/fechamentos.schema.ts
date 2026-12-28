import { z } from 'zod'
import { data, dinheiro, ticker } from '../../common/campos.ts'

const resumo = z.object({
  destaques: z.array(z.object({ titulo: z.string().max(80), texto: z.string().max(400) })).max(6),
  fiqueDeOlho: z.array(z.string().max(300)).max(6).default([]),
  fontes: z.array(z.object({ titulo: z.string().max(120), url: z.url({ protocol: /^https?$/ }) })).max(20).default([]),
})
export type Resumo = z.infer<typeof resumo>

export const novoFechamento = z.object({
  data: data.describe('Dia do pregão, AAAA-MM-DD'),
  cotacoes: z.array(z.object({
    ticker,
    preco: dinheiro.describe('Preço de fechamento do dia'),
    precoAnterior: dinheiro.optional().describe('Fechamento do pregão anterior. Omita se não tiver certeza.'),
  })).min(1).max(200)
    .refine(l => new Set(l.map(c => c.ticker)).size === l.length, 'Há um ativo repetido nas cotações.'),
  ibovespaPct: z.number().min(-50).max(50).optional().describe('Variação do Ibovespa no dia, em %'),
  resumo: resumo.optional().describe('O que mexeu com a carteira, em linguagem simples'),
})
export type NovoFechamento = z.infer<typeof novoFechamento>
