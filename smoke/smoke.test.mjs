// Smoke: depois de subir, o painel está de pé? Só leitura, então pode rodar com a sua carteira real.
// Cada teste cobre uma peça, da página ao banco. O primeiro que falha mostra onde está o problema.
import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'

const URL_PAINEL = process.env.URL_PAINEL ?? 'http://localhost'
const MCP = process.env.MCP_ARQUIVO ?? '/app/dist/mcp.js'
const ESPERA = Number(process.env.ESPERA_SEGUNDOS ?? 15)
const abrir = (caminho, opcoes) => fetch(URL_PAINEL + caminho, { signal: AbortSignal.timeout(5000), ...opcoes })
const json = async caminho => {
  const r = await abrir(caminho)
  assert.equal(r.status, 200, `${caminho} respondeu ${r.status}`)
  return r.json()
}

// Dá um tempo para quem acabou de subir. Se não ficar pronto, os testes dizem qual peça falta.
before(async () => {
  for (let i = 0; i < ESPERA; i++) {
    if (await abrir('/api/saude').then(r => r.ok, () => false)) return
    await new Promise(ok => setTimeout(ok, 1000))
  }
})

test('Página abre', async () => {
  const r = await abrir('/')
  assert.equal(r.status, 200, `respondeu ${r.status}`)
  const html = await r.text()
  assert.match(html, /<div id="raiz">/)
  const arquivos = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(m => m[1])
  assert.ok(arquivos.some(a => a.endsWith('.js')) && arquivos.some(a => a.endsWith('.css')), 'faltam JS ou CSS na página')
  for (const a of arquivos) {
    const f = await abrir(a)
    assert.equal(f.status, 200, a)
    assert.match(f.headers.get('content-type') ?? '', a.endsWith('.css') ? /css/ : /javascript/, a)
  }
})

test('Backend responde', async () => {
  // Uma rota que não existe: quem devolve este JSON é o backend, sem tocar no banco.
  const r = await abrir('/api/rota-que-nao-existe')
  assert.equal(r.status, 404, `respondeu ${r.status}`)
  assert.ok((await r.json()).erro)
})

test('Banco de dados conectado', async () => {
  assert.deepEqual(await json('/api/saude'), { ok: true })
})

test('Carteira carrega e as contas batem', async () => {
  for (const c of ['/api/operacoes', '/api/proventos', '/api/metas']) assert.ok(Array.isArray(await json(c)), c)
  const p = await json('/api/painel')
  const soma = p.posicoes.reduce((s, x) => s + (x.valor ?? 0), 0)
  assert.ok(Math.abs(soma - p.valor) < 0.02, `total ${p.valor}, soma dos ativos ${soma}`)
})

test('Outros sites não leem sua carteira', async () => {
  const r = await abrir('/api/painel', { headers: { Origin: 'https://site-de-fora.com' } })
  assert.equal(r.status, 403, `respondeu ${r.status}`)
})

test('Claude consegue acessar (MCP)', async () => {
  const cliente = new Client({ name: 'smoke', version: '1' })
  await cliente.connect(new StdioClientTransport({ command: process.execPath, args: [MCP], env: process.env, stderr: 'ignore' }))
  try {
    const { tools } = await cliente.listTools()
    for (const nome of ['ver_carteira', 'registrar_fechamento', 'registrar_operacao']) assert.ok(tools.some(t => t.name === nome), `falta ${nome}`)
    const r = await cliente.callTool({ name: 'ver_carteira', arguments: {} })
    assert.ok(!r.isError, r.content[0].text)
    assert.equal(JSON.parse(r.content[0].text).valor, (await json('/api/painel')).valor)
  } finally {
    await cliente.close()
  }
})
