import { readFile } from 'node:fs/promises'
import { request } from 'node:http'
import type { AddressInfo } from 'node:net'
import { resolve } from 'node:path'
import { describe, expect, onTestFinished, test } from 'vitest'
import { criarApp } from '../../src/app.ts'
import { bancoDeTeste } from '../apoio/banco-de-teste.ts'

async function subirApi() {
  const db = await bancoDeTeste()
  const servidor = criarApp(db).listen(0, '127.0.0.1')
  await new Promise(ok => servidor.once('listening', ok))
  onTestFinished(() => new Promise<void>(ok => { servidor.close(() => ok()); servidor.closeAllConnections() }))
  const porta = (servidor.address() as AddressInfo).port
  const chamar = async (metodo: string, caminho: string, corpo?: unknown): Promise<{ status: number; corpo: any }> => {
    const r = await fetch(`http://127.0.0.1:${porta}/api${caminho}`, {
      method: metodo,
      ...(corpo === undefined ? {} : corpo instanceof Uint8Array
        ? { body: corpo as Uint8Array<ArrayBuffer>, headers: { 'Content-Type': 'application/octet-stream' } }
        : { body: typeof corpo === 'string' ? corpo : JSON.stringify(corpo), headers: { 'Content-Type': 'application/json' } }),
    })
    return { status: r.status, corpo: r.status === 204 ? null : await r.json() }
  }
  return { porta, chamar }
}
const compra = { data: '2026-01-05', ticker: 'TEST3', nome: 'Empresa Teste', tipo: 'compra', quantidade: 10, precoUnitario: 10 }

describe('operações', () => {
  test('registra, lista e exclui', async () => {
    const { chamar } = await subirApi()
    const r = await chamar('POST', '/operacoes', compra)
    expect(r.status).toBe(201)
    expect((await chamar('GET', '/operacoes')).corpo).toEqual([{ id: r.corpo.id, data: '2026-01-05', ticker: 'TEST3', tipo: 'compra', quantidade: 10, valor: 100 }])
    expect((await chamar('DELETE', `/operacoes/${r.corpo.id}`)).status).toBe(204)
    expect((await chamar('GET', '/operacoes')).corpo).toEqual([])
  })
  test('devolve 400 com motivo claro', async () => {
    const { chamar } = await subirApi()
    await chamar('POST', '/operacoes', compra)
    const erro = async (corpo: unknown) => { const r = await chamar('POST', '/operacoes', corpo); expect(r.status).toBe(400); return r.corpo.erro }
    expect(await erro(compra)).toMatch(/Já existe um lançamento igual/)
    expect(await erro({ ...compra, tipo: 'venda', quantidade: 11 })).toMatch(/só havia 10/)
    expect(await erro({ ...compra, ticker: 'NOVO3', nome: undefined })).toMatch(/Informe também o nome/)
    expect(await erro({ ...compra, quantidade: null })).toMatch(/^quantidade:/)
    expect(await erro('{quebrado')).toMatch(/JSON válido/)
    expect((await chamar('DELETE', '/operacoes/999')).status).toBe(400)
    expect((await chamar('DELETE', '/operacoes/abc')).status).toBe(400)
    expect((await chamar('GET', '/operacoes')).corpo).toHaveLength(1)
  })
})

test('fechamento alimenta o painel, o histórico e a página do ativo', async () => {
  const { chamar } = await subirApi()
  await chamar('POST', '/operacoes', compra)
  const f = (data: string, preco: number, precoAnterior: number) => chamar('POST', '/fechamentos', { data, ibovespaPct: 0.5, cotacoes: [{ ticker: 'TEST3', preco, precoAnterior }] })
  expect((await f('2026-01-06', 11, 10)).status).toBe(201)
  await f('2026-01-07', 12, 11)
  await f('2026-01-07', 13, 11) // corrige o mesmo dia
  const p = (await chamar('GET', '/painel')).corpo
  expect(p).toMatchObject({ data: '2026-01-07', valor: 130, resultado: 30, diaValor: 20, ibovespaPct: 0.5 })
  expect(p.historico.map((h: { valor: number }) => h.valor)).toEqual([110, 130])
  expect((await chamar('GET', '/painel?data=2026-01-06')).corpo.valor).toBe(110)
  expect((await chamar('GET', '/painel?data=2026-01-01')).status).toBe(400)
  expect((await chamar('GET', '/ativos/TEST3')).corpo.precos).toHaveLength(2)
  expect((await chamar('GET', '/ativos/NADA3')).status).toBe(400)
})

test('proventos e metas: registra, lista e exclui', async () => {
  const { chamar } = await subirApi()
  await chamar('POST', '/operacoes', compra)
  const provento = { data: '2026-01-10', ticker: 'TEST3', tipo: 'Dividendo', valor: 1.23 }
  const p = await chamar('POST', '/proventos', provento)
  expect(p.status).toBe(201)
  expect((await chamar('POST', '/proventos', provento)).status).toBe(400)
  expect((await chamar('GET', '/painel')).corpo.proventos).toBe(1.23)
  expect((await chamar('DELETE', `/proventos/${p.corpo.id}`)).status).toBe(204)
  const m = await chamar('POST', '/metas', { nome: 'Reserva', valorAlvo: 5000 })
  expect((await chamar('GET', '/metas')).corpo).toEqual([{ id: m.corpo.id, nome: 'Reserva', valorAlvo: 5000, prazo: null }])
  expect((await chamar('DELETE', `/metas/${m.corpo.id}`)).status).toBe(204)
})

test('importa o extrato da B3 e não duplica ao repetir', async () => {
  const { chamar } = await subirApi()
  const extrato = new Uint8Array(await readFile(resolve(import.meta.dirname, '../apoio/extrato-ficticio.xlsx')))
  expect((await chamar('POST', '/importacao-b3', extrato)).corpo).toMatchObject({ novas: 5, jaExistiam: 0 })
  expect((await chamar('POST', '/importacao-b3', extrato)).corpo).toMatchObject({ novas: 0, jaExistiam: 5 })
  const p = (await chamar('GET', '/painel')).corpo
  expect(p.posicoes.map((x: { ticker: string; quantidade: number; precoMedio: number }) => [x.ticker, x.quantidade, x.precoMedio]).sort()).toEqual([['EXMP3', 15, 35], ['FICT11', 6, 95]])
  expect(p.lucroRealizado).toBe(5)
  const ruim = await chamar('POST', '/importacao-b3', new TextEncoder().encode('não é planilha'))
  expect(ruim).toMatchObject({ status: 400, corpo: { erro: expect.stringMatching(/Não consegui abrir/) } })
})

test('só aceita acesso deste computador', async () => {
  const { porta } = await subirApi()
  const status = (headers: Record<string, string>) => new Promise<number>((ok, falha) =>
    request({ host: '127.0.0.1', port: porta, path: '/api/painel', headers }, r => { r.resume(); ok(r.statusCode!) }).on('error', falha).end())
  expect(await status({ Host: `localhost:${porta}` })).toBe(200)
  expect(await status({ Host: 'site-malicioso.com' })).toBe(403)
  expect(await status({ Host: `localhost:${porta}`, Origin: 'https://site-malicioso.com' })).toBe(403)
})

test('saúde e rota inexistente', async () => {
  const { chamar } = await subirApi()
  expect((await chamar('GET', '/saude')).corpo).toEqual({ ok: true })
  expect((await chamar('GET', '/nada')).status).toBe(404)
})
