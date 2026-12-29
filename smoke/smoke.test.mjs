// Smoke: depois de subir, o painel está de pé? Só leitura, então pode rodar com a sua carteira real.
// Cada teste cobre uma peça, da página ao banco. O primeiro que falha mostra onde está o problema.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createInterface } from 'node:readline'
import { before, test } from 'node:test'

const URL_PAINEL = process.env.URL_PAINEL ?? 'http://localhost'
const MCP = process.env.MCP ?? '/app/mcp'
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
  for (const c of ['/api/operacoes', '/api/proventos']) assert.ok(Array.isArray(await json(c)), c)
  const p = await json('/api/painel')
  const soma = p.posicoes.reduce((s, x) => s + (x.valor ?? 0), 0)
  assert.ok(Math.abs(soma - p.valor) < 0.02, `total ${p.valor}, soma dos ativos ${soma}`)
})

test('Outros sites não leem sua carteira', async () => {
  const r = await abrir('/api/painel', { headers: { Origin: 'https://site-de-fora.com' } })
  assert.equal(r.status, 403, `respondeu ${r.status}`)
})

/** Conversa com o servidor MCP como o Claude faz: uma mensagem JSON por linha, pelo stdin e stdout. */
function abrirMcp() {
  const p = spawn(MCP, { stdio: ['pipe', 'pipe', 'ignore'] })
  const linhas = createInterface({ input: p.stdout })
  const enviar = m => p.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...m })}\n`)
  let id = 0
  return {
    avisar: method => enviar({ method }),
    async pedir(method, params) {
      const resposta = once(linhas, 'line', { signal: AbortSignal.timeout(20_000) })
      enviar({ id: ++id, method, params })
      const r = JSON.parse((await resposta)[0])
      assert.ok(r.id === id && r.result, `${method}: ${JSON.stringify(r.error ?? r)}`)
      return r.result
    },
    fechar: () => p.stdin.end(),
  }
}

test('Claude consegue acessar (MCP)', async () => {
  const mcp = abrirMcp()
  try {
    await mcp.pedir('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'smoke', version: '1' } })
    mcp.avisar('notifications/initialized')
    const { tools } = await mcp.pedir('tools/list', {})
    for (const nome of ['ver_carteira', 'registrar_fechamento', 'registrar_operacao']) assert.ok(tools.some(t => t.name === nome), `falta ${nome}`)
    const r = await mcp.pedir('tools/call', { name: 'ver_carteira', arguments: {} })
    assert.ok(!r.isError, r.content[0].text)
    assert.equal(JSON.parse(r.content[0].text).valor, (await json('/api/painel')).valor)
  } finally {
    mcp.fechar()
  }
})
