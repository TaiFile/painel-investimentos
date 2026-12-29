import { resolve } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { test as base, type Page } from '@playwright/test'
import pg from 'pg'

export const EXTRATO = resolve(import.meta.dirname, 'extrato-ficticio.xlsx')
type Mcp = (ferramenta: string, dados: Record<string, unknown>) => Promise<string>

async function limparBanco() {
  const url = process.env.DATABASE_URL ?? ''
  // Trava: estes testes apagam tudo. Só rodam no banco feito para isso.
  if (!/\/painel_teste$/.test(url)) throw new Error('Os testes e2e só rodam no banco painel_teste.')
  const c = new pg.Client({ connectionString: url })
  await c.connect()
  await c.query('TRUNCATE ativos, operacoes, proventos, fechamentos, cotacoes, metas RESTART IDENTITY CASCADE')
  await c.end()
}

export const test = base.extend<{ bancoLimpo: void; mcp: Mcp }>({
  bancoLimpo: [async ({}, usar) => { await limparBanco(); await usar() }, { auto: true }],
  /** O mesmo servidor MCP que o Claude usa, em um processo separado. */
  mcp: async ({}, usar) => {
    const cliente = new Client({ name: 'e2e', version: '1' })
    await cliente.connect(new StdioClientTransport({
      command: process.execPath, args: [process.env.MCP_ARQUIVO ?? '/backend/dist/mcp.js'], env: process.env as Record<string, string>,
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
