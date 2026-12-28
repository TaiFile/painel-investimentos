import { describe, expect, test } from 'vitest'
import { paraCentavos, paraReais } from '../../src/common/dinheiro.ts'
import { classificar } from '../../src/features/ativos/ativos.ts'
import { novoFechamento } from '../../src/features/fechamentos/fechamentos.schema.ts'
import { novaOperacao } from '../../src/features/operacoes/operacoes.schema.ts'

const op = (o: object = {}) => novaOperacao.safeParse({ data: '2026-01-05', ticker: 'TEST3', tipo: 'compra', quantidade: 1, precoUnitario: 10, ...o })

test('centavos não acumulam erro de ponto flutuante', () => {
  expect(paraCentavos(0.1 + 0.2)).toBe(30)
  expect(paraCentavos(3 * 33.33)).toBe(9_999)
  expect(paraReais(123_456)).toBe(1234.56)
})

test.each([
  ['ACOES FUNDAMENTOS FUNDO DE I', 'ETF'],
  ['TREND ETF NASDAQ 100 FDO. ÍNDICE', 'ETF'],
  ['LOGISTICA FII RESP LTDA', 'Fundo imobiliário'],
  ['FUNDO DE INVESTIMENTO IMOBILIÁRIO', 'Fundo imobiliário'],
  ['INDUSTRIAS ROMI S.A.', 'Ação'],
])('classifica %s como %s', (nome, classe) => { expect(classificar(nome)).toBe(classe) })

describe('operação', () => {
  test('aceita o código em minúsculas e com espaço', () => { expect(op({ ticker: ' petr4 ' }).data?.ticker).toBe('PETR4') })
  test.each([
    ['código inválido', { ticker: 'PETROBRAS' }], ['data futura', { data: '2999-01-01' }], ['data que não existe', { data: '2026-02-30' }],
    ['quantidade zero', { quantidade: 0 }], ['preço negativo', { precoUnitario: -1 }], ['preço vazio', { precoUnitario: null }], ['tipo desconhecido', { tipo: 'troca' }],
  ])('recusa %s', (_n, o) => { expect(op(o).success).toBe(false) })
  test('explica o erro em português', () => { expect(op({ quantidade: null }).error!.issues[0].message).toMatch(/^Entrada inválida: esperava um número/) })
})

describe('fechamento', () => {
  const base = { data: '2026-01-05', cotacoes: [{ ticker: 'TEST3', preco: 10 }] }
  test('recusa ativo repetido', () => {
    expect(novoFechamento.safeParse({ ...base, cotacoes: [...base.cotacoes, { ticker: 'test3', preco: 11 }] }).success).toBe(false)
  })
  test('recusa fonte que não seja um link web', () => {
    const resumo = (url: string) => ({ ...base, resumo: { destaques: [], fontes: [{ titulo: 'x', url }] } })
    expect(novoFechamento.safeParse(resumo('javascript:alert(1)')).success).toBe(false)
    expect(novoFechamento.safeParse(resumo('https://b3.com.br')).success).toBe(true)
  })
})
