import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, expect, test } from 'vitest'
import type { Indice, Indices } from '../../src/domain/modelos.ts'
import { App } from '../../src/presentation/App.tsx'
import { limpo, painel } from '../apoio/exemplos.ts'

const A = 'http://localhost:3000/api'
const indice = (i: Partial<Indice>): Indice => ({
  id: 'x', nome: 'X', detalhe: '', unidade: 'reais', grupo: 'mercado', atual: 10, data: '2026-01-06', antigo: false, desde: null, variacaoPct: 5, valores: [0, 2, 5], ...i,
})
const indices = (periodo = '1a'): Indices => ({
  periodo: periodo as Indices['periodo'], datas: ['2025-01-06', '2025-07-06', '2026-01-06'], falhas: ['Dólar'],
  indices: [
    indice({ id: 'selic', nome: 'Selic', unidade: 'pct', atual: 13.75, variacaoPct: 13, valores: [0, 6, 13] }),
    indice({ id: 'ipca', nome: 'IPCA', unidade: 'pct', atual: 4.5, variacaoPct: 4, valores: [0, 4, null] }),
    indice({ id: 'ibovespa', nome: 'Ibovespa', unidade: 'pontos', atual: 150000.4, variacaoPct: -3 }),
    indice({ id: 'FICT11', nome: 'FICT11', grupo: 'carteira', desde: periodo === '10a' ? '2021-05-01' : null }),
  ],
})
const servidor = setupServer(
  http.get(`${A}/painel`, () => HttpResponse.json(painel({ data: null, datas: [], posicoes: [], historico: [], resumo: null }))),
  http.get(`${A}/operacoes`, () => HttpResponse.json([])),
  http.get(`${A}/proventos`, () => HttpResponse.json([])),
  http.get(`${A}/metas`, () => HttpResponse.json([])),
  http.get(`${A}/taxas`, () => HttpResponse.json({ selic: 13.75, cdi: 13.65, ipca12m: 4.5 })),
  http.get(`${A}/indices`, ({ request }) => HttpResponse.json(indices(new URL(request.url).searchParams.get('periodo')!))),
  http.get(`${A}/noticias`, () => HttpResponse.json({ falhas: ['Livecoins'], noticias: [
    { titulo: 'Ibovespa sobe', url: 'https://www.infomoney.com.br/a', publicadaEm: new Date(Date.now() - 2 * 3_600_000).toISOString(), fonte: 'InfoMoney', tema: 'brasil' },
    { titulo: 'Bitcoin cai', url: 'https://livecoins.com.br/b', publicadaEm: new Date().toISOString(), fonte: 'Livecoins', tema: 'bitcoin' },
  ] })),
)
beforeAll(() => servidor.listen({ onUnhandledFrame: 'error' }))
afterAll(() => servidor.close())
afterEach(() => servidor.resetHandlers())
const abrir = async (rota: string) => {
  location.hash = rota
  render(<App />)
  await screen.findByRole('navigation', { name: 'Páginas' })
  return userEvent.setup()
}
const trocar = async (u: ReturnType<typeof userEvent.setup>, campo: HTMLElement, valor: string) => { await u.clear(campo); if (valor) await u.type(campo, valor) }

test('notícias: separa os assuntos, abre no site original e avisa quem não respondeu', async () => {
  const u = await abrir('#/noticias')
  const n = await screen.findByRole('link', { name: 'Ibovespa sobe' })
  expect(n).toHaveAttribute('href', 'https://www.infomoney.com.br/a')
  expect(n).toHaveAttribute('rel', 'noopener noreferrer')
  expect(screen.getByText('há 2 horas')).toBeInTheDocument()
  expect(screen.getByText('Sem resposta agora de: Livecoins.')).toBeInTheDocument()
  await u.click(screen.getByRole('button', { name: 'Bitcoin' }))
  expect(screen.getByRole('link', { name: 'Bitcoin cai' })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Ibovespa sobe' })).not.toBeInTheDocument()
})

test('longo prazo: recalcula ao digitar e explica o que está errado', async () => {
  const u = await abrir('#/ferramentas')
  await waitFor(() => expect(screen.getByLabelText(/^Inflação/)).toHaveValue('4,5'))
  await trocar(u, screen.getByLabelText(/^Valor inicial/), '1.000')
  await trocar(u, screen.getByLabelText(/^Aporte por mês/), '0')
  await trocar(u, screen.getByLabelText(/^Prazo/), '2')
  const r = within(screen.getByRole('region', { name: 'Resultado' }))
  expect(limpo(r.getByRole('heading', { level: 2 }).nextElementSibling!.textContent)).toBe('R$ 1.210,00')
  await trocar(u, screen.getByLabelText(/^Prazo/), '')
  expect(screen.getByRole('alert')).toHaveTextContent('O prazo vai de 1 a 60 anos')
})

test('renda fixa: usa o CDI de hoje, troca o imposto e reordena', async () => {
  const u = await abrir('#/ferramentas/renda-fixa')
  await waitFor(() => expect(screen.getByLabelText(/^CDI esperado/)).toHaveValue('13,65'))
  const ordem = () => within(screen.getByRole('list', { name: 'Resultado da comparação' })).getAllByRole('listitem').map(l => l.querySelector('b')!.textContent)
  const lci = within(screen.getByRole('group', { name: 'LCI ou LCA' }))
  await trocar(u, lci.getByLabelText(/^Taxa/), '97')
  expect(ordem()[0]).toBe('LCI ou LCA')
  await u.selectOptions(lci.getByLabelText('Imposto de renda'), 'regressivo')
  expect(ordem()[0]).toBe('CDB')
  await u.click(screen.getByRole('button', { name: 'Adicionar' }))
  expect(ordem()).toHaveLength(4)
  await u.click(screen.getByRole('button', { name: 'Tirar CDB' }))
  expect(ordem()).not.toContain('CDB')
  await trocar(u, screen.getByLabelText(/^CDI esperado/), '')
  expect(screen.getByRole('alert')).toHaveTextContent('Informe o CDI')
})

test('renda fixa: sem as taxas do dia, pede o CDI em vez de inventar', async () => {
  servidor.use(http.get(`${A}/taxas`, () => HttpResponse.json({ selic: null, cdi: null, ipca12m: null })))
  await abrir('#/ferramentas/renda-fixa')
  expect(await screen.findByRole('alert')).toHaveTextContent('Informe o CDI')
})

test('índices: liga, desliga e muda o período', async () => {
  const u = await abrir('#/ferramentas/indices')
  const ibov = await screen.findByRole('button', { name: /Ibovespa/ })
  expect(ibov).toHaveTextContent('150.000 pontos')
  expect(screen.getByText('Não consegui buscar: Dólar. Tente de novo em alguns minutos.')).toBeInTheDocument()
  const lido = () => document.querySelector('.leitura-series')!.textContent
  // O IPCA ainda não tem o último mês: vale o número mais recente.
  expect(lido()).toBe('Selic +13,0%IPCA +4,0%Ibovespa +5,0%')
  await u.click(ibov)
  expect(lido()).not.toContain('Ibovespa')
  await u.click(screen.getByRole('button', { name: /FICT11/ }))
  expect(lido()).toContain('FICT11')
  await u.click(screen.getByRole('button', { name: '10 anos' }))
  expect(await screen.findByText(/FICT11 não entra no gráfico: os dados começam em 05\/2021/)).toBeInTheDocument()
})

test('índices: erro na API oferece tentar de novo', async () => {
  servidor.use(http.get(`${A}/indices`, () => HttpResponse.json({ erro: 'Algo falhou.' }, { status: 500 }), { once: true }))
  const u = await abrir('#/ferramentas/indices')
  expect(await screen.findByRole('alert')).toHaveTextContent('Algo falhou.')
  await u.click(screen.getByRole('button', { name: 'Tentar de novo' }))
  expect(await screen.findByRole('button', { name: /Selic/ })).toBeInTheDocument()
})
