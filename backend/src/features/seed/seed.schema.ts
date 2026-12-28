import { z } from 'zod'
import { classe, ticker } from '../../common/campos.ts'
import { novoFechamento } from '../fechamentos/fechamentos.schema.ts'
import { novaMeta } from '../metas/metas.schema.ts'
import { novaOperacao } from '../operacoes/operacoes.schema.ts'
import { novoProvento } from '../proventos/proventos.schema.ts'

/** Usa os mesmos esquemas da API: uma seed inválida é recusada como qualquer pedido. */
export const arquivoDeSeed = z.object({
  ativos: z.array(z.object({ ticker, nome: z.string().trim().min(2).max(120), classe })),
  operacoes: z.array(novaOperacao),
  proventos: z.array(novoProvento).default([]),
  fechamentos: z.array(novoFechamento).default([]),
  metas: z.array(novaMeta).default([]),
})
