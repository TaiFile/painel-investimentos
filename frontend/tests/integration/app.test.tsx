import { File as ArquivoDoNode } from 'node:buffer'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import type { Operacao, Painel } from '../../src/domain/modelos.ts'
import { App } from '../../src/presentation/App.tsx'
import { limpo, painel } from '../apoio/exemplos.ts'

let atual: Painel, operacoes: Operacao[], enviados: unknown[]
const A = 'http://localhost:3000/api'
const servidor = setupServer(
  http.get(`${A}/painel`, ({ request }) => {
    const data = new URL(request.url).searchParams.get('data')
    return HttpResponse.json(data ? { ...atual, data, valor: 850 } : atual)
  }),
  http.get(`${A}/operacoes`, () => HttpResponse.json(operacoes)),
  http.get(`${A}/proventos`, () => HttpResponse.json([{ id: 1, data: '2026-01-15', ticker: 'FICT11', tipo: 'Rendimento', valor: 4.8 }])),
  http.get(`${A}/comparacao`, () => HttpResponse.json({ comparacao: { data: '2026-01-06', desde: '2026-01-05', carteira: 34.8, cdi: 20, ibovespa: null } })),
)
beforeAll(() => servidor.listen({ onUnhandledFrame: 'error' }))
afterAll(() => servidor.close())
afterEach(() => servidor.resetHandlers())
beforeEach(() => {
  atual = painel(); enviados = []
  operacoes = [{ id: 1, data: '2026-01-05', ticker: 'EXMP3', tipo: 'compra', quantidade: 10, valor: 300 }]
})
const abrir = async (rota = '') => {
  location.hash = rota
  render(<App />)
  await screen.findByRole('navigation', { name: 'Páginas' })
  return userEvent.setup()
}

test('visão geral mostra os números que a API devolveu', async () => {
  await abrir()
  expect(limpo(document.querySelector('.total')!.textContent)).toBe('R$ 900,00')
  expect(screen.getByText('Dia calmo.')).toBeInTheDocument()
  expect(screen.getByText(/quando houver dois dias gravados/)).toBeInTheDocument()
})

test('API fora do ar: explica e recupera ao tentar de novo', async () => {
  servidor.use(http.get(`${A}/painel`, () => HttpResponse.error(), { once: true }))
  render(<App />)
  expect(await screen.findByRole('alert')).toHaveTextContent('O servidor do painel não respondeu')
  await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
  expect(await screen.findByRole('heading', { name: 'Visão geral' })).toBeInTheDocument()
})

test('carteira vazia convida a importar', async () => {
  atual = painel({ data: null, datas: [], valor: 0, posicoes: [], historico: [], resumo: null })
  operacoes = []
  await abrir()
  expect(screen.getByRole('heading', { name: 'Sua carteira ainda está vazia' })).toBeInTheDocument()
  expect(screen.getByLabelText('Importar extrato da B3')).toBeInTheDocument()
})

test('registrar operação envia números certos e atualiza a tela', async () => {
  servidor.use(http.post(`${A}/operacoes`, async ({ request }) => {
    enviados.push(await request.json())
    atual = painel({ valor: 1234.5 })
    return HttpResponse.json({ id: 2 }, { status: 201 })
  }))
  const u = await abrir()
  await u.click(screen.getByRole('button', { name: 'Registrar operação' }))
  const d = within(screen.getByRole('dialog'))
  await u.type(d.getByLabelText('Ativo'), 'exmp3')
  await u.type(d.getByLabelText('Quantidade'), '1.000')
  await u.type(d.getByLabelText('Preço por unidade'), '1,25')
  expect(limpo(d.getByText(/Total de/).textContent)).toBe('Total de R$ 1.250,00')
  await u.click(d.getByRole('button', { name: 'Registrar operação' }))
  await waitFor(() => expect(limpo(document.querySelector('.total')!.textContent)).toBe('R$ 1.234,50'))
  expect(enviados).toEqual([expect.objectContaining({ ticker: 'EXMP3', tipo: 'compra', quantidade: 1000, precoUnitario: 1.25 })])
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('operação repetida pede confirmação antes de duplicar', async () => {
  servidor.use(http.post(`${A}/operacoes`, async ({ request }) => {
    const c = await request.json() as { permitirRepetida?: boolean }
    enviados.push(c)
    return c.permitirRepetida ? HttpResponse.json({ id: 2 }, { status: 201 }) : HttpResponse.json({ erro: 'Já existe um lançamento igual a este (nº 1).' }, { status: 400 })
  }))
  const u = await abrir()
  await u.click(screen.getByRole('button', { name: 'Registrar operação' }))
  const d = within(screen.getByRole('dialog'))
  await u.type(d.getByLabelText('Ativo'), 'EXMP3')
  await u.type(d.getByLabelText('Quantidade'), '10')
  await u.type(d.getByLabelText('Preço por unidade'), '30')
  await u.click(d.getByRole('button', { name: 'Registrar operação' }))
  await u.click(await d.findByLabelText('Foram mesmo duas operações iguais'))
  await u.click(d.getByRole('button', { name: 'Registrar operação' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(enviados.map(e => Boolean((e as { permitirRepetida?: boolean }).permitirRepetida))).toEqual([false, true])
})

test('esconder valores continua ligado ao abrir de novo', async () => {
  const u = await abrir()
  await u.click(screen.getByRole('button', { name: 'Esconder valores' }))
  expect(document.querySelector('.total')).toHaveTextContent('R$ ••••')
  document.body.innerHTML = ''
  render(<App />)
  expect(await screen.findByRole('button', { name: 'Mostrar valores' })).toBeInTheDocument()
})

test('navega para outro dia gravado e volta', async () => {
  atual = painel({ datas: ['2026-01-05', '2026-01-06'], historico: [{ data: '2026-01-05', valor: 850, investido: 870, diaPct: 0, ibovespaPct: 0 }, ...painel().historico] })
  const u = await abrir()
  await u.click(screen.getByRole('button', { name: 'Ver o dia gravado anterior' }))
  expect(await screen.findByText(/5 de janeiro/)).toBeInTheDocument()
  await u.click(screen.getByRole('button', { name: 'Ver o próximo dia gravado' }))
  expect(await screen.findByText(/6 de janeiro/)).toBeInTheDocument()
})

test('a visão geral responde quanto ganhou, se valeu a pena, a renda e quem ajudou', async () => {
  await abrir()
  const cartao = (titulo: string) => limpo(screen.getByRole('heading', { name: titulo }).closest('section')!.textContent)
  expect(cartao('Seu resultado de verdade')).toContain('+R$ 34,80') // 30 de valorização + 4,80 de rendimento
  expect(cartao('Seu resultado de verdade')).not.toContain('Vendas já feitas')
  await waitFor(() => expect(cartao('Valeu a pena?')).toContain('Sua carteira está R$ 14,80 acima do CDI.'))
  expect(cartao('Valeu a pena?')).toContain('Se fosse no Ibovespasem dados agora')
  expect(cartao('Valeu a pena?')).toContain('pouco tempo')
  expect(cartao('Quem ajudou e quem atrapalhou')).toMatch(/^Quem ajudou e quem atrapalhouEXMP3\+R\$ 30,00.*63% do dinheiro está em FICT11\. Se ele cair 10%, você perde R\$ 57,00, ou 6,3% da carteira\.$/)
  expect(cartao('Quanto pinga por mês')).toContain('Histórico')
})

test('sem preço de algum ativo, não compara com o CDI', async () => {
  servidor.use(http.get(`${A}/comparacao`, () => HttpResponse.json({ comparacao: null })))
  await abrir()
  expect(await screen.findByText('Aparece quando todos os seus ativos tiverem preço gravado.')).toBeInTheDocument()
})

test('excluir só acontece depois de confirmar', async () => {
  const excluidas: string[] = []
  servidor.use(http.delete(`${A}/operacoes/:id`, ({ params }) => { excluidas.push(String(params.id)); operacoes = []; return new HttpResponse(null, { status: 204 }) }))
  const u = await abrir('#/movimentacoes')
  const confirmar = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  const botao = screen.getByRole('button', { name: /Excluir Compra de 10/ })
  await u.click(botao)
  expect(excluidas).toEqual([])
  await u.click(botao)
  await waitFor(() => expect(excluidas).toEqual(['1']))
  confirmar.mockRestore()
})

test.each([['#/ativos', 'Ativos'], ['#/movimentacoes', 'Movimentações'], ['#/rendimentos', 'Visão geral'], ['#/nao-existe', 'Visão geral']])(
  'a rota %s abre %s', async (rota, titulo) => {
    await abrir(rota)
    expect(screen.getByRole('heading', { level: 1, name: titulo })).toBeInTheDocument()
  })

test('página do ativo: preço, resultado e movimentações', async () => {
  servidor.use(http.get(`${A}/ativos/EXMP3`, () => HttpResponse.json({
    ticker: 'EXMP3', nome: 'Empresa Exemplo', classe: 'Ação', precos: [{ data: '2026-01-05', preco: 32 }, { data: '2026-01-06', preco: 33 }], operacoes, proventos: [],
  })))
  const u = await abrir()
  await u.click(screen.getAllByRole('link', { name: /EXMP3/ })[0])
  expect(await screen.findByRole('heading', { name: 'Empresa Exemplo' })).toBeInTheDocument()
  expect(limpo(document.querySelector('.leitura')!.textContent)).toBe('Em 06/01/2026: R$ 33,00')
  expect(limpo(screen.getByText(/Compra de 10/).textContent)).toBe('Compra de 10 a R$ 30,00')
})

test('ativo que não existe explica e oferece a volta', async () => {
  servidor.use(http.get(`${A}/ativos/NADA3`, () => HttpResponse.json({ erro: 'NADA3 não está no painel.' }, { status: 400 })))
  await abrir('#/ativos/NADA3')
  expect(await screen.findByRole('alert')).toHaveTextContent('NADA3 não está no painel.')
  expect(screen.getByRole('link', { name: 'Ver todos os ativos' })).toHaveAttribute('href', '#/ativos')
})

test('registra um rendimento', async () => {
  servidor.use(http.post(`${A}/proventos`, async ({ request }) => { enviados.push(await request.json()); return HttpResponse.json({ id: 2 }, { status: 201 }) }))
  const u = await abrir('#/movimentacoes')
  await u.click(screen.getByRole('button', { name: 'Registrar rendimento' }))
  const d = within(screen.getByRole('dialog'))
  await u.selectOptions(d.getByLabelText('Ativo'), 'FICT11')
  await u.type(d.getByLabelText('Valor recebido'), '4,86')
  await u.click(d.getByRole('button', { name: 'Registrar rendimento' }))
  await waitFor(() => expect(enviados).toEqual([expect.objectContaining({ ticker: 'FICT11', tipo: 'Rendimento', valor: 4.86 })]))
})

test('importação mostra o resultado e o que ficou de fora; arquivo errado mostra o motivo', async () => {
  servidor.use(http.post(`${A}/importacao-b3`, () => HttpResponse.json({ novas: 5, jaExistiam: 1, ignoradas: ['Tesouro Selic'] })))
  const u = await abrir('#/movimentacoes')
  const campo = screen.getByLabelText('Importar extrato da B3')
  // O fetch do Node não aceita o File do jsdom. O envio pelo navegador real está no e2e.
  const arquivo = new ArquivoDoNode(['x'], 'extrato.xlsx') as unknown as File
  await u.upload(campo, arquivo)
  expect(await screen.findByText('5 lançamentos novos. 1 já existiam.')).toBeInTheDocument()
  expect(screen.getByText('Tesouro Selic')).toBeInTheDocument()
  servidor.use(http.post(`${A}/importacao-b3`, () => HttpResponse.json({ erro: 'Não consegui abrir o arquivo.' }, { status: 400 })))
  await u.upload(campo, arquivo)
  expect(await screen.findByRole('alert')).toHaveTextContent('Não consegui abrir o arquivo.')
})

test('com dois dias gravados, compara com o Ibovespa', async () => {
  atual = painel({ datas: ['2026-01-05', '2026-01-06'], historico: [{ data: '2026-01-05', valor: 850, investido: 870, diaPct: 9, ibovespaPct: 9 }, { data: '2026-01-06', valor: 900, investido: 870, diaPct: 2, ibovespaPct: -1 }] })
  const u = await abrir()
  await u.click(screen.getByRole('button', { name: 'Comparar com o Ibovespa' }))
  expect(document.querySelector('.leitura')).toHaveTextContent('carteira +2,00%, Ibovespa −1,00%')
})
