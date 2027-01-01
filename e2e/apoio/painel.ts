import { resolve } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { test as base, type Page } from '@playwright/test'
import pg from 'pg'

export const EXTRATO = resolve(import.meta.dirname, 'extrato-ficticio.xlsx')
type Mcp = (ferramenta: string, dados: Record<string, unknown>) => Promise<string>

export type Sql = (consulta: string, valores?: unknown[]) => Promise<unknown>

const sql: Sql = async (consulta, valores) => {
  const url = process.env.BANCO_DE_TESTE ?? ''
  // Trava: estes testes apagam tudo. Só rodam no banco feito para isso.
  if (!/\/painel_teste$/.test(url)) throw new Error('Os testes e2e só rodam no banco painel_teste.')
  const c = new pg.Client({ connectionString: url })
  await c.connect()
  try { await c.query(consulta, valores) } finally { await c.end() }
}
const limparBanco = () => sql('TRUNCATE ativos, operacoes, proventos, fechamentos, cotacoes, atualizacoes_do_claude, atualizacoes_automaticas, proventos_do_banco, renda_fixa, taxas_dos_cofrinhos, contas_do_banco, categorias_escolhidas, limites_de_gasto, investimentos_desligados, negocios_da_corretora, posicoes_na_corretora RESTART IDENTITY CASCADE')

export const test = base.extend<{ bancoLimpo: void; sql: Sql; mcp: Mcp }>({
  sql: async ({}, usar) => { await usar(sql) },
  bancoLimpo: [async ({ page }, usar) => {
    await limparBanco()
    // Quase todos conferem a tabela. Os cartões têm um teste só deles, que tira esta escolha.
    await page.addInitScript(() => { localStorage.getItem('painel:ver-ativos') ?? localStorage.setItem('painel:ver-ativos', '"lista"') })
    await usar()
  }, { auto: true }],
  /** O mesmo servidor MCP que o Claude usa, em um processo separado. */
  mcp: async ({}, usar) => {
    const cliente = new Client({ name: 'e2e', version: '1' })
    await cliente.connect(new StdioClientTransport({
      command: process.env.MCP ?? '/app/mcp', env: process.env as Record<string, string>,
    }))
    await usar(async (name, dados) => {
      const r = await cliente.callTool({ name, arguments: dados })
      const texto = (r.content as { text: string }[])[0].text
      if (r.isError) throw new Error(texto)
      return texto
    })
    await cliente.close()
  },
})
export { expect } from '@playwright/test'

export async function importarExtrato(page: Page) {
  const pronta = page.waitForResponse(r => r.url().endsWith('/api/importacao-b3') && r.ok())
  await page.getByLabel('Importar extrato da B3').setInputFiles(EXTRATO)
  await pronta
}
export async function registrar(page: Page, o: { tipo?: 'Compra' | 'Venda'; ativo: string; data: string; quantidade: string; preco: string }) {
  await page.getByRole('button', { name: 'Registrar operação' }).click()
  const d = page.getByRole('dialog')
  await d.getByLabel(o.tipo ?? 'Compra').check()
  await d.getByLabel('Ativo', { exact: true }).fill(o.ativo)
  await d.getByLabel('Data').fill(o.data)
  await d.getByLabel('Quantidade').fill(o.quantidade)
  await d.getByLabel('Preço por unidade').fill(o.preco)
  await d.getByRole('button', { name: 'Registrar operação' }).click()
  return d
}
export const linha = (page: Page, ativo: string) => page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: ativo }) })
export const cartao = (page: Page, titulo: string) => page.locator('section').filter({ has: page.getByRole('heading', { name: titulo, exact: true }) }).last()
