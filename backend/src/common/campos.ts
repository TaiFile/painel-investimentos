import { z } from 'zod'

z.config(z.locales.pt())

const hojeSP = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })

export const data = z.iso.date('Use a data no formato AAAA-MM-DD.')
  .refine(d => d <= hojeSP(), 'A data não pode estar no futuro.')
export const ticker = z.string().trim().toUpperCase()
  .regex(/^[A-Z][A-Z0-9]{3}\d{1,2}$/, 'Código inválido. Exemplo: PETR4.')
export const dinheiro = z.number().min(0.01).max(1e9)
export const classe = z.enum(['Ação', 'ETF', 'Fundo imobiliário'])
export const parametroId = z.object({ id: z.coerce.number().int().positive().max(2147483647) })
export type Classe = z.infer<typeof classe>
