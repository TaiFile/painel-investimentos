import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, expect, test } from 'vitest'
import type { Indice, Indices } from '../../src/domain/modelos.ts'
import { App } from '../../src/presentation/App.tsx'
import { limpo, painel } from '../apoio/exemplos.ts'

const A = 'http://localhost:3000/api'
const indice = (i: Partial<Indice>): Indice => ({
  id: 'x', nome: 'X', detalhe: 'Explicação.', unidade: 'reais', medida: 'em reais', grupo: 'mercado', atual: 10, data: '2026-01-06', antigo: false, desde: null, variacaoPct: 5, ultimaPct: 0.5, taxas: null, valores: [0, 2, 5], ...i,
})
const indices = (periodo = '1a'): Indices => ({
  periodo: periodo as Indices['periodo'], datas: ['2025-01-06', '2025-07-06', '2026-01-06'], falhas: ['Dólar'],
  indices: [
    indice({ id: 'selic', nome: 'Selic', unidade: 'pct', atual: 13.75, medida: 'ao ano', ultimaPct: null, taxas: [15, 14, 13.75], variacaoPct: 13, valores: [0, 6, 13] }),
    indice({ id: 'ipca', nome: 'IPCA', unidade: 'pct', atual: 4.5, medida: 'em 12 meses', ultimaPct: 0.36, taxas: [0.2, 0.3, 0.36], data: '2025-11-30', ...(periodo === '1m' ? { variacaoPct: null, valores: [0, null, null] } : { variacaoPct: 4, valores: [0, 4, null] }) }),
    indice({ id: 'ibovespa', nome: 'Ibovespa', unidade: 'pontos', atual: 150000.4, medida: 'pontos', variacaoPct: -3 }),
    indice({ id: 'FICT11', nome: 'FICT11', grupo: 'carteira', desde: periodo === '10a' ? '2021-05-01' : null }),
  ],
})
// Longe no tempo e constante, para o teste não depender do dia em que roda.
const focus = { data: '2026-01-02', antigo: false, selic: [{ ano: 2090, valor: 13.75 }], ipca: [{ ano: 2090, valor: 4 }] }
const servidor = setupServer(
  http.get(`${A}/painel`, () => HttpResponse.json(painel({ data: null, datas: [], posicoes: [], historico: [], resumo: null }))),
  http.get(`${A}/operacoes`, () => HttpResponse.json([])),
  http.get(`${A}/proventos`, () => HttpResponse.json([])),
  http.get(`${A}/rentabilidade`, () => HttpResponse.json({ rentabilidade: null, semPreco: [] })),
  http.get(`${A}/atualizacoes`, () => HttpResponse.json({ precos: null, rendimentos: null, tesouro: null, rendimentosLigados: false, claude: null })),
  http.get(`${A}/taxas`, () => HttpResponse.json({ selic: 13.75, cdi: 13.65, ipca12m: 4.5 })),
  http.get(`${A}/focus`, () => HttpResponse.json(focus)),
  http.get(`${A}/indices`, ({ request }) => HttpResponse.json(indices(new URL(request.url).searchParams.get('periodo')!))),
  http.get(`${A}/noticias`, () => HttpResponse.json({ falhas: ['Livecoins'], noticias: [
    { titulo: 'Ibovespa sobe', url: 'https://www.infomoney.com.br/a', publicadaEm: new Date(Date.now() - 2 * 3_600_000).toISOString(), fonte: 'InfoMoney', tema: 'brasil', ativos: [] },
    { titulo: 'Bitcoin cai', url: 'https://livecoins.com.br/b', publicadaEm: new Date().toISOString(), fonte: 'Livecoins', tema: 'bitcoin', ativos: ['FICT11'] },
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
  expect(screen.queryByRole('button', { name: 'Meus ativos' })).not.toBeInTheDocument()
  await u.click(screen.getByRole('button', { name: 'Bitcoin' }))
  expect(screen.getByRole('link', { name: 'Bitcoin cai' })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Ibovespa sobe' })).not.toBeInTheDocument()
})

const meuDia = {
  data: '2026-01-06', variacao: 8.4, variacaoPct: 0.7, ibovespaPct: -0.4, semPreco: ['NOVO3'],
  ativos: [{ ticker: 'EXMP3', variacaoPct: 1.5, variacao: 9.1 }, { ticker: 'FICT11', variacaoPct: -0.1, variacao: -0.7 }],
  pontos: [{ ticker: 'EXMP3', tipo: 'concentracao', pct: 48.8 }, { ticker: 'FICT11', tipo: 'queda-no-mes', pct: -12.4 }],
}
test('notícias com carteira: resumo do dia, pontos de atenção e primeiro as dos meus ativos', async () => {
  servidor.use(http.get(`${A}/painel`, () => HttpResponse.json(painel())), http.get(`${A}/meu-dia`, () => HttpResponse.json(meuDia)))
  const u = await abrir('#/noticias')
  const resumo = (await screen.findByRole('heading', { name: 'Resumo da sua carteira' })).closest('section')!
  expect(limpo(resumo.textContent)).toContain('+R$ 8,40 (+0,70%)Quem mais ajudou foi EXMP3, com +R$ 9,10. Quem mais pesou foi FICT11, com −R$ 0,70. O Ibovespa caiu 0,4%.')
  expect(resumo).toHaveTextContent('Sem preço deste dia: NOVO3.')
  const pontos = screen.getByRole('heading', { name: 'Pontos de atenção' }).closest('section')!
  expect(pontos).toHaveTextContent('É 49% da sua carteira. Se cair 10%, a carteira cai 4,9%.')
  expect(pontos).toHaveTextContent('Caiu 12% em um mês.')
  expect(pontos).toHaveTextContent('não recomendação')
  expect(await screen.findByRole('button', { name: 'Meus ativos' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByRole('link', { name: 'Bitcoin cai' }).closest('li')).toHaveTextContent('FICT11')
  expect(screen.queryByRole('link', { name: 'Ibovespa sobe' })).not.toBeInTheDocument()
  await u.click(screen.getByRole('button', { name: 'Investimentos no Brasil' }))
  expect(screen.getByRole('link', { name: 'Ibovespa sobe' })).toBeInTheDocument()
})

test('notícias com carteira: sem os preços, avisa e mostra as notícias assim mesmo', async () => {
  servidor.use(http.get(`${A}/painel`, () => HttpResponse.json(painel())),
    http.get(`${A}/meu-dia`, () => HttpResponse.json({ ...meuDia, data: null, variacao: null, ativos: [], pontos: [] })))
  await abrir('#/noticias')
  expect(await screen.findByText('Não consegui buscar os preços dos seus ativos agora.')).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Pontos de atenção' })).not.toBeInTheDocument()
  expect(await screen.findByRole('link', { name: 'Bitcoin cai' })).toBeInTheDocument()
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
  const ibov = await screen.findByRole('button', { name: 'Comparar Ibovespa no gráfico' })
  const cartao = (nome: string) => limpo(screen.getByRole('heading', { name: nome }).closest('li')!.textContent)
  expect(cartao('Ibovespa')).toContain('150.000pontos−3,0% em 1 ano+0,5% em 06/01')
  expect(cartao('Selic')).toContain('13,75%ao ano+13,0% em 1 anoacumulado')
  expect(cartao('IPCA')).toContain('4,5%em 12 meses+4,0% em 1 ano+0,36% em novembro')
  expect(screen.getByText('Não consegui buscar: Dólar. Tente de novo em alguns minutos.')).toBeInTheDocument()
  const lido = () => document.querySelector('.leitura-series')!.textContent
  // O IPCA ainda não tem o último mês: vale o número mais recente.
  expect(lido()).toBe('Selic +13,0%IPCA +4,0%Ibovespa +5,0%')
  await u.click(ibov)
  expect(lido()).not.toContain('Ibovespa')
  await u.click(screen.getByRole('button', { name: 'Comparar FICT11 no gráfico' }))
  expect(lido()).toContain('FICT11')
  await u.click(screen.getByRole('button', { name: '10 anos' }))
  expect(await screen.findByText(/FICT11 não entra no gráfico: os dados começam em 05\/2021/)).toBeInTheDocument()
})

test('índices: o "?" explica, e o que não saiu no período não vira zero', async () => {
  const u = await abrir('#/ferramentas/indices')
  const ajuda = (await screen.findByLabelText('O que é Selic?')).closest('details')!
  await u.click(screen.getByLabelText('O que é Selic?'))
  expect(ajuda.open).toBe(true)
  await u.click(screen.getByRole('button', { name: '1 mês' }))
  expect(ajuda.open).toBe(false)
  expect(await screen.findByText('Nada divulgado em 1 mês')).toBeInTheDocument()
  expect(screen.getByText(/IPCA não entra no gráfico: nada foi divulgado/)).toBeInTheDocument()
})

test('índices: erro na API oferece tentar de novo', async () => {
  servidor.use(http.get(`${A}/indices`, () => HttpResponse.json({ erro: 'Algo falhou.' }, { status: 500 }), { once: true }))
  const u = await abrir('#/ferramentas/indices')
  expect(await screen.findByRole('alert')).toHaveTextContent('Algo falhou.')
  await u.click(screen.getByRole('button', { name: 'Tentar de novo' }))
  expect(await screen.findByRole('button', { name: 'Comparar Selic no gráfico' })).toBeInTheDocument()
})

/** Fecha a página e abre de novo, como recarregar. */
const reabrir = async (rota: string) => { cleanup(); return abrir(rota) }

test('as calculadoras lembram o que foi digitado, e dá para voltar ao exemplo', async () => {
  let u = await abrir('#/ferramentas/longo-prazo')
  await trocar(u, screen.getByLabelText(/^Aporte por mês/), '750')
  await u.click(screen.getByLabelText('Aumentar o aporte pela inflação todo ano'))
  await u.click(within(screen.getByRole('main')).getByRole('link', { name: 'Renda fixa' }))
  const nome = within(await screen.findByRole('group', { name: 'CDB' })).getByLabelText('Nome')
  await trocar(u, nome, 'CDB do banco')
  await u.click(screen.getByRole('button', { name: 'Tirar Tesouro IPCA+' }))
  await u.click(screen.getByRole('link', { name: 'Longo prazo' }))
  expect(await screen.findByLabelText(/^Aporte por mês/)).toHaveValue('750')

  u = await reabrir('#/ferramentas/renda-fixa')
  expect(screen.getByRole('group', { name: 'CDB do banco' })).toBeInTheDocument()
  expect(screen.queryByRole('group', { name: 'Tesouro IPCA+' })).not.toBeInTheDocument()
  // O CDI não foi digitado, então continua acompanhando o de hoje.
  await waitFor(() => expect(screen.getByLabelText(/^CDI esperado/)).toHaveValue('13,65'))
  await u.click(screen.getByRole('button', { name: 'Voltar ao exemplo' }))
  expect(screen.getByRole('group', { name: 'Tesouro IPCA+' })).toBeInTheDocument()

  await reabrir('#/ferramentas/longo-prazo')
  expect(screen.getByLabelText(/^Aporte por mês/)).toHaveValue('750')
  expect(screen.getByLabelText('Aumentar o aporte pela inflação todo ano')).toBeChecked()
})

test('índices lembram o período e o que foi escolhido', async () => {
  const u = await abrir('#/ferramentas/indices')
  await u.click(await screen.findByRole('button', { name: 'Comparar Ibovespa no gráfico' }))
  await u.click(screen.getByRole('button', { name: '5 anos' }))
  await reabrir('#/ferramentas/indices')
  expect(await screen.findByRole('button', { name: 'Comparar Ibovespa no gráfico' })).toHaveAttribute('aria-pressed', 'false')
  expect(screen.getByRole('button', { name: '5 anos' })).toHaveAttribute('aria-pressed', 'true')
})

test.each(['{quebrado', '{"valor":1}', '{"valor":"1","meses":"1","cdi":null,"ipca":null,"linhas":[{"id":1,"tipo":"outro"}]}', '[]', '"x"'])('dado gravado estragado (%s) não quebra a tela', async gravado => {
  localStorage.setItem('painel:renda-fixa', gravado)
  await abrir('#/ferramentas/renda-fixa')
  expect(screen.getByRole('group', { name: 'CDB' })).toBeInTheDocument()
})

test('renda fixa: começa pelo Focus, troca para as taxas de hoje e respeita o que foi digitado', async () => {
  const u = await abrir('#/ferramentas/renda-fixa')
  const campo = (nome: RegExp) => screen.getByLabelText(nome)
  await waitFor(() => expect(campo(/^IPCA esperado/)).toHaveValue('4'))
  expect(screen.getByText(/pelo Relatório Focus, do Banco Central, com projeções até 02\/01\/2026/)).toBeInTheDocument()
  await u.click(screen.getByRole('button', { name: 'Taxas de hoje' }))
  expect(campo(/^IPCA esperado/)).toHaveValue('4,5')
  await trocar(u, campo(/^CDI esperado/), '9')
  expect(screen.getByText(/Usando o que você digitou/)).toBeInTheDocument()
  await u.click(screen.getByRole('button', { name: 'Projeção do Focus' }))
  expect(campo(/^CDI esperado/)).toHaveValue('13,65')
  expect(campo(/^IPCA esperado/)).toHaveValue('4')
})

test('renda fixa: sem o Focus, usa as taxas de hoje e avisa', async () => {
  servidor.use(http.get(`${A}/focus`, () => HttpResponse.json(null)))
  await abrir('#/ferramentas/renda-fixa')
  expect(await screen.findByText('Não consegui buscar o Focus agora. Usando as taxas de hoje.')).toBeInTheDocument()
  await waitFor(() => expect(screen.getByLabelText(/^IPCA esperado/)).toHaveValue('4,5'))
  expect(screen.queryByRole('button', { name: 'Projeção do Focus' })).not.toBeInTheDocument()
})

test('renda fixa: o que foi guardado antes de existir o Focus continua valendo', async () => {
  localStorage.setItem('painel:renda-fixa', JSON.stringify({ valor: '5.000', meses: '12', cdi: null, ipca: null, linhas: [{ id: 1, nome: 'Meu CDB', tipo: 'cdi', taxa: '105', imposto: 'regressivo' }] }))
  await abrir('#/ferramentas/renda-fixa')
  expect(screen.getByRole('group', { name: 'Meu CDB' })).toBeInTheDocument()
  await waitFor(() => expect(screen.getByLabelText(/^IPCA esperado/)).toHaveValue('4'))
})

test('renda fixa: gráfico, prós e contras e cenários acompanham os investimentos', async () => {
  const u = await abrir('#/ferramentas/renda-fixa')
  expect(await screen.findByRole('heading', { name: 'Por que CDB rende mais' })).toBeInTheDocument()
  const lci = within(screen.getByRole('region', { name: 'Prós e contras de LCI ou LCA' }))
  expect(lci.getByText(/^Não paga IR: um CDB teria de pagar \d+% do CDI para empatar\.$/)).toBeInTheDocument()
  expect(lci.getByText('Costuma ter um prazo mínimo sem poder resgatar.')).toBeInTheDocument()
  expect(within(screen.getByRole('region', { name: 'Prós e contras de Tesouro IPCA+' })).getByText('Quem garante o pagamento é o Tesouro Nacional.')).toBeInTheDocument()

  const leitura = () => limpo(document.querySelector('.leitura-series')!.textContent)
  expect(leitura()).toMatch(/^CDB R\$ 2\./)
  await u.click(screen.getByRole('button', { name: 'Diferença' }))
  expect(leitura()).toMatch(/^CDB R\$ 0,00LCI ou LCA −R\$/)

  const linha = within(screen.getByRole('table', { name: 'Cenários' })).getByRole('row', { name: /^CDB/ })
  expect(within(linha).getAllByRole('cell')).toHaveLength(4)
  // Valor alto passa do que o FGC cobre.
  await trocar(u, screen.getByLabelText(/^Valor aplicado/), '300.000')
  expect(within(screen.getByRole('region', { name: 'Prós e contras de CDB' })).getByText(/Passa dos R\$ 250 mil/)).toBeInTheDocument()
})

test('renda fixa: com um investimento só, não compara com ninguém', async () => {
  localStorage.setItem('painel:renda-fixa', JSON.stringify({ valor: '5.000', meses: '1', base: 'hoje', cdi: null, ipca: null, linhas: [{ id: 1, nome: 'Meu papel', tipo: 'prefixado', taxa: '10', imposto: 'isento' }] }))
  await abrir('#/ferramentas/renda-fixa')
  expect(await screen.findByRole('heading', { name: 'Resumo de Meu papel' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Diferença' })).not.toBeInTheDocument()
  expect(screen.getByText('Confira se tem a garantia do FGC e quem é o emissor.')).toBeInTheDocument()
  expect(screen.queryByText('rende mais')).not.toBeInTheDocument()
})

const comparavel = (id: string, nome: string, niveis: (number | null)[], ate = '2026-01-06') => ({ id, nome, detalhe: '', ate, niveis })
const comparativo = { datas: ['2025-01-06', '2025-07-06', '2026-01-06'], semDados: ['CDB X'],
  investimentos: [comparavel('EXMP3', 'EXMP3', [1, 1.1, 1.3]), comparavel('cofrinho:c:Viagem', 'Cofrinho Viagem', [null, 1, 1.05])],
  indices: [comparavel('cdi', 'CDI', [1, 1.06, 1.13]), comparavel('ipca', 'IPCA', [1, 1.04, null], '2025-11-30'), comparavel('ouro', 'Ouro', [1, 1, 2])] }

test('comparativo: simula o mesmo dinheiro, muda a taxa do CDI e a escolha', async () => {
  const pedidos: (string | null)[] = []
  servidor.use(http.get(`${A}/comparativo`, ({ request }) => { pedidos.push(new URL(request.url).searchParams.get('desde')); return HttpResponse.json(comparativo) }))
  const u = await abrir('#/comparativo')
  const tabela = async () => limpo((await screen.findByRole('table', { name: 'Quanto cada um teria virado' })).querySelector('tbody')!.textContent)
  // Com o cofrinho, todos começam quando ele começou.
  expect(await tabela()).toContain('EXMP3R$ 1.181,82+18,18%+R$ 115,78')
  expect(screen.getByText(/Cofrinho Viagem só tem dados desde 06\/07\/2025/)).toBeInTheDocument()
  expect(screen.getByText('Sem dados para comparar: CDB X.')).toBeInTheDocument()

  await u.click(screen.getByRole('button', { name: 'Cofrinho Viagem' }))
  expect(await tabela()).toBe('EXMP3R$ 1.300,00+30,00%+R$ 170,00CDIR$ 1.130,00+13,00%–IPCAaté 30/11/2025R$ 1.040,00+4,00%−R$ 90,00')
  await trocar(u, screen.getByLabelText(/^CDI rendendo/), '120')
  await trocar(u, screen.getByLabelText(/^Se eu tivesse colocado/), '2.000')
  expect(await tabela()).toContain('120% do CDIR$ 2.315,')
  await u.selectOptions(screen.getByLabelText('Comparar com'), 'ipca')
  expect(screen.getByRole('columnheader', { name: 'Contra IPCA' })).toBeInTheDocument()
  await u.click(screen.getByRole('button', { name: '6 meses' }))
  await waitFor(() => expect(pedidos).toHaveLength(2))

  // Lembra do que foi escolhido.
  await reabrir('#/comparativo')
  expect(await screen.findByRole('button', { name: 'Cofrinho Viagem' })).toHaveAttribute('aria-pressed', 'false')
  await trocar(u, screen.getByLabelText(/^Se eu tivesse colocado/), '')
  expect(screen.getByRole('alert')).toHaveTextContent('Informe quanto dinheiro comparar')
})
