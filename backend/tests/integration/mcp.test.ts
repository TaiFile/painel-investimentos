import { resolve } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import type { Transport } from '@modelcontextprotocol/sdk/shared/transport.js'
import { expect, onTestFinished, test } from 'vitest'
import { criarServidorMcp } from '../../src/mcp-servidor.ts'
import { bancoDeTeste } from '../apoio/banco-de-teste.ts'

async function conectar(transporte: Transport) {
  const cliente = new Client({ name: 'teste', version: '1' })
  await cliente.connect(transporte)
  onTestFinished(() => cliente.close())
  return async (name: string, args: Record<string, unknown> = {}) => {
    const r = await cliente.callTool({ name, arguments: args })
    const texto = (r.content as { text: string }[])[0].text
    return { erro: Boolean(r.isError), texto, json: () => JSON.parse(texto) }
  }
}
async function conectarEmMemoria() {
  const [doCliente, doServidor] = InMemoryTransport.createLinkedPair()
  await criarServidorMcp(await bancoDeTeste()).connect(doServidor)
  return conectar(doCliente)
}
const compra = { data: '2026-01-05', ticker: 'TEST3', nome: 'Empresa Teste', tipo: 'compra', quantidade: 10, precoUnitario: 10 }

test('oferece as ferramentas e avisa quais só leem', async () => {
  const [doCliente, doServidor] = InMemoryTransport.createLinkedPair()
  await criarServidorMcp(await bancoDeTeste()).connect(doServidor)
  const cliente = new Client({ name: 'teste', version: '1' })
  await cliente.connect(doCliente)
  onTestFinished(() => cliente.close())
  const { tools } = await cliente.listTools()
  expect(tools.map(f => f.name).sort()).toEqual([
    'criar_meta', 'excluir_meta', 'excluir_operacao', 'listar_metas', 'listar_operacoes', 'listar_proventos',
    'registrar_fechamento', 'registrar_operacao', 'registrar_provento', 'ver_carteira'])
  expect(tools.filter(f => f.annotations?.readOnlyHint).map(f => f.name).sort()).toEqual(['listar_metas', 'listar_operacoes', 'listar_proventos', 'ver_carteira'])
})

test('rotina diária: compra, fechamento e leitura da carteira', async () => {
  const chamar = await conectarEmMemoria()
  expect((await chamar('registrar_operacao', compra)).erro).toBe(false)
  const f = await chamar('registrar_fechamento', {
    data: '2026-01-06', ibovespaPct: 0.5, cotacoes: [{ ticker: 'TEST3', preco: 11, precoAnterior: 10 }],
    resumo: { destaques: [{ titulo: 'Teste', texto: 'Subiu.' }] },
  })
  expect(f.json()).toMatchObject({ valor: 110, diaPct: 10, semPrecoDoDia: [] })
  await chamar('registrar_provento', { data: '2026-01-06', ticker: 'TEST3', tipo: 'Dividendo', valor: 2 })
  const carteira = (await chamar('ver_carteira')).json()
  expect(carteira).toMatchObject({ valor: 110, proventos: 2, resumo: { destaques: [{ titulo: 'Teste', texto: 'Subiu.' }], fiqueDeOlho: [], fontes: [] } })
  expect(carteira).not.toHaveProperty('historico')
})

test('erros voltam como texto que o Claude pode explicar, sem gravar nada', async () => {
  const chamar = await conectarEmMemoria()
  await chamar('registrar_operacao', compra)
  expect(await chamar('registrar_operacao', compra)).toMatchObject({ erro: true, texto: expect.stringMatching(/Já existe/) })
  expect(await chamar('registrar_operacao', { ...compra, tipo: 'venda', quantidade: 99 })).toMatchObject({ erro: true, texto: expect.stringMatching(/só havia 10/) })
  expect(await chamar('registrar_fechamento', { data: '2026-01-06', cotacoes: [{ ticker: 'NADA3', preco: 1 }] })).toMatchObject({ erro: true })
  expect((await chamar('registrar_operacao', { ...compra, quantidade: -1 })).erro).toBe(true)
  expect((await chamar('ver_carteira')).json().data).toBeNull()
  expect((await chamar('listar_operacoes')).json()).toHaveLength(1)
})

test('metas e exclusão', async () => {
  const chamar = await conectarEmMemoria()
  const { id } = (await chamar('criar_meta', { nome: 'Reserva', valorAlvo: 1000 })).json()
  expect((await chamar('listar_metas')).json()).toHaveLength(1)
  expect((await chamar('excluir_meta', { id })).json()).toEqual({ excluida: id })
  const op = (await chamar('registrar_operacao', compra)).json()
  await chamar('excluir_operacao', { id: op.id })
  expect((await chamar('listar_operacoes')).json()).toEqual([])
})

test('o processo de verdade fala o protocolo pelo stdio', async () => {
  const db = await bancoDeTeste()
  const { connectionString } = db.options as { connectionString: string }
  const raiz = resolve(import.meta.dirname, '../..')
  const chamar = await conectar(new StdioClientTransport({
    command: process.execPath, args: ['--import', 'tsx', 'src/mcp.ts'], cwd: raiz, env: { ...process.env, DATABASE_URL: connectionString } as Record<string, string>,
  }))
  expect((await chamar('ver_carteira')).json().posicoes).toEqual([])
})
