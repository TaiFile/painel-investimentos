import assert from 'node:assert/strict'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'vitest'
import { verPainel } from '../../src/features/carteira/carteira.service.ts'
import { excluirOperacao, listarOperacoes } from '../../src/features/operacoes/operacoes.service.ts'
import { aplicarSeed } from '../../src/features/seed/seed.service.ts'
import { bancoDeTeste } from '../apoio/banco-de-teste.ts'

test('a seed de exemplo entra uma vez e não volta depois de apagada', async () => {
  const db = await bancoDeTeste()
  assert.match(await aplicarSeed(db, 'carteira.exemplo.json'), /aplicada \(3 operações/)
  assert.equal((await verPainel(db)).posicoes.length, 3)
  await excluirOperacao(db, (await listarOperacoes(db))[0].id)
  assert.match(await aplicarSeed(db, 'carteira.exemplo.json'), /já foi aplicada/)
  assert.equal((await listarOperacoes(db)).length, 2)
})

test('seed inválida não deixa nada pela metade, e a corrigida entra depois', async () => {
  const db = await bancoDeTeste()
  const pasta = await mkdtemp(join(tmpdir(), 'seed-'))
  const ativos = [{ ticker: 'TEST3', nome: 'Empresa Teste', classe: 'Ação' }]
  const op = (tipo: string, quantidade: number, data: string) => ({ data, ticker: 'TEST3', tipo, quantidade, precoUnitario: 10 })
  const gravar = (vendidas: number) => writeFile(join(pasta, 'a.json'), JSON.stringify({ ativos, operacoes: [op('venda', vendidas, '2026-01-06'), op('compra', 5, '2026-01-05')] }))
  await gravar(6)
  await assert.rejects(() => aplicarSeed(db, 'a.json', pasta), /só havia 5/)
  assert.equal((await listarOperacoes(db)).length, 0)
  await gravar(2)
  assert.match(await aplicarSeed(db, 'a.json', pasta), /aplicada/)
})

test('sem arquivo ou com dados no banco, a seed não mexe em nada', async () => {
  const db = await bancoDeTeste()
  assert.match(await aplicarSeed(db, 'nao-existe.json'), /começa vazio/)
  await assert.rejects(() => aplicarSeed(db, '../.env'), /nome de um .json/)
  await db.query("INSERT INTO ativos VALUES ('TEST3', 'Empresa Teste', 'Ação')")
  assert.match(await aplicarSeed(db, 'carteira.exemplo.json'), /já tem dados/)
  assert.equal((await listarOperacoes(db)).length, 0)
})
