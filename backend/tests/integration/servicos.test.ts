import assert from 'node:assert/strict'
import { test } from 'vitest'
import { verPainel } from '../../src/features/carteira/carteira.service.ts'
import { verAtivo } from '../../src/features/detalhe-ativo/detalhe-ativo.service.ts'
import { novoFechamento } from '../../src/features/fechamentos/fechamentos.schema.ts'
import { registrarFechamento } from '../../src/features/fechamentos/fechamentos.service.ts'
import { importarMovimentacao } from '../../src/features/importacao-b3/importacao-b3.service.ts'
import { novaMeta } from '../../src/features/metas/metas.schema.ts'
import { criarMeta, excluirMeta, listarMetas } from '../../src/features/metas/metas.service.ts'
import { novaOperacao } from '../../src/features/operacoes/operacoes.schema.ts'
import { excluirOperacao, listarOperacoes, registrarOperacao } from '../../src/features/operacoes/operacoes.service.ts'
import { bancoDeTeste } from '../apoio/banco-de-teste.ts'

const op = (o: object) => novaOperacao.parse({ data: '2026-01-05', ticker: 'TEST3', nome: 'Empresa Teste', tipo: 'compra', quantidade: 10, precoUnitario: 10, ...o })

test('preço médio, venda parcial e lucro realizado', async () => {
  const db = await bancoDeTeste()
  await registrarOperacao(db, op({}))
  await registrarOperacao(db, op({ data: '2026-01-06', precoUnitario: 20 }))
  await registrarOperacao(db, op({ data: '2026-01-07', tipo: 'venda', quantidade: 5, precoUnitario: 18 }))
  await registrarFechamento(db, novoFechamento.parse({ data: '2026-01-08', cotacoes: [{ ticker: 'TEST3', preco: 16, precoAnterior: 15 }] }))
  const p = await verPainel(db)
  assert.equal(p.posicoes[0].quantidade, 15)
  assert.equal(p.posicoes[0].precoMedio, 15)
  assert.equal(p.lucroRealizado, 15)
  assert.equal(p.valor, 240)
  assert.equal(p.resultado, 15)
  assert.equal(p.diaValor, 15)
})

test('recusa venda sem saldo, repetição e exclusão que deixaria saldo negativo', async () => {
  const db = await bancoDeTeste()
  const id = await registrarOperacao(db, op({}))
  await assert.rejects(() => registrarOperacao(db, op({})), /Já existe/)
  await assert.rejects(() => registrarOperacao(db, op({ tipo: 'venda', quantidade: 11 })), /só havia 10/)
  assert.equal((await listarOperacoes(db)).length, 1)
  await registrarOperacao(db, op({ data: '2026-01-06', tipo: 'venda' }))
  await assert.rejects(() => excluirOperacao(db, id), /só havia 0/)
  assert.equal((await listarOperacoes(db)).length, 2)
})

test('preço de outro dia é marcado e não entra na variação do dia', async () => {
  const db = await bancoDeTeste()
  await registrarOperacao(db, op({}))
  await registrarOperacao(db, op({ ticker: 'OUTR3', nome: 'Outra' }))
  await registrarFechamento(db, novoFechamento.parse({ data: '2026-01-08', cotacoes: [{ ticker: 'TEST3', preco: 11 }, { ticker: 'OUTR3', preco: 10 }] }))
  await registrarFechamento(db, novoFechamento.parse({ data: '2026-01-09', cotacoes: [{ ticker: 'OUTR3', preco: 12, precoAnterior: 10 }] }))
  const p = await verPainel(db)
  assert.deepEqual(p.semPrecoDoDia, ['TEST3'])
  assert.equal(p.posicoes.find(x => x.ticker === 'TEST3')!.dataPreco, '2026-01-08')
  assert.equal(p.diaValor, 20)
  assert.equal(p.valor, 230)
  assert.deepEqual(p.historico.map(h => h.valor), [210, 230])
})

test('importação da B3 não duplica e reconhece lançamento manual', async () => {
  const db = await bancoDeTeste()
  await registrarOperacao(db, op({ data: '2026-01-05' }))
  const cab = ['Entrada/Saída', 'Data', 'Movimentação', 'Produto', 'Instituição', 'Quantidade', 'Preço unitário', 'Valor da Operação']
  const linhas = [cab,
    ['Credito', '07/01/2026', 'Transferência - Liquidação', 'TEST3 - Empresa Teste', 'X', 10, 10, 100],
    ['Credito', '08/01/2026', 'Transferência - Liquidação', 'ABCD11 - FUNDO DE INDICE', 'X', 1, 50, 50],
    ['Credito', '08/01/2026', 'Transferência - Liquidação', 'ABCD11 - FUNDO DE INDICE', 'X', 1, 50, 50],
    ['Credito', '09/01/2026', 'Rendimento', 'ABCD11 - FUNDO DE INDICE', 'X', 2, 1, 2],
    ['Credito', '09/01/2026', 'Compra', 'Tesouro Selic 2031', 'X', 1, 100, 100],
  ]
  const a = await importarMovimentacao(db, linhas)
  assert.deepEqual([a.novas, a.jaExistiam, a.ignoradas.length], [3, 1, 1])
  const b = await importarMovimentacao(db, linhas)
  assert.deepEqual([b.novas, b.jaExistiam], [0, 4])
  assert.equal((await verPainel(db)).posicoes.find(p => p.ticker === 'ABCD11')!.classe, 'ETF')
})

test('duas vendas ao mesmo tempo não furam o saldo', async () => {
  const db = await bancoDeTeste()
  await registrarOperacao(db, op({}))
  const venda = (preco: number) => registrarOperacao(db, op({ data: '2026-01-06', tipo: 'venda', quantidade: 8, precoUnitario: preco }))
  const r = await Promise.allSettled([venda(11), venda(12)])
  assert.deepEqual(r.map(x => x.status).sort(), ['fulfilled', 'rejected'])
})

test('aporte não conta como rentabilidade no histórico', async () => {
  const db = await bancoDeTeste()
  await registrarOperacao(db, op({}))
  await registrarFechamento(db, novoFechamento.parse({ data: '2026-01-08', ibovespaPct: 1, cotacoes: [{ ticker: 'TEST3', preco: 10, precoAnterior: 10 }] }))
  await registrarOperacao(db, op({ data: '2026-01-09', quantidade: 90 }))
  await registrarFechamento(db, novoFechamento.parse({ data: '2026-01-09', ibovespaPct: -1, cotacoes: [{ ticker: 'TEST3', preco: 11, precoAnterior: 10 }] }))
  const h = (await verPainel(db)).historico
  assert.deepEqual(h.map(x => x.valor), [100, 1100])
  assert.deepEqual(h.map(x => x.diaPct), [0, 10])
  assert.deepEqual(h.map(x => x.ibovespaPct), [1, -1])
  const a = await verAtivo(db, 'TEST3')
  assert.deepEqual(a.precos.map(p => p.preco), [10, 11])
  assert.equal(a.operacoes.length, 2)
  await assert.rejects(() => verAtivo(db, 'NADA3'), /não está no painel/)
})

test('metas: cria, lista e exclui', async () => {
  const db = await bancoDeTeste()
  const id = await criarMeta(db, novaMeta.parse({ nome: 'Reserva', valorAlvo: 5000.5, prazo: '2030-01-01' }))
  assert.deepEqual(await listarMetas(db), [{ id, nome: 'Reserva', valorAlvo: 5000.5, prazo: '2030-01-01' }])
  await excluirMeta(db, id)
  assert.equal((await listarMetas(db)).length, 0)
})
