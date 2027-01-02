import { File as ArquivoDoNode } from 'node:buffer'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import type { Operacao, Painel } from '../../src/domain/modelos.ts'
import { hojeEmSaoPaulo } from '../../src/domain/regras.ts'
import { App } from '../../src/presentation/App.tsx'
import { limpo, painel } from '../apoio/exemplos.ts'

let atual: Painel, operacoes: Operacao[], enviados: unknown[]
const A = 'http://localhost:3000/api'
const ganho = (valor: number, pct: number) => ({ valor, pct })
const resumo = (dia: { valor: number; pct: number }) => ({ dia, mes: ganho(20, 2.3), ano: ganho(20, 2.3), total: ganho(20, 2.3) })
const ganhos = { semPreco: [], ganhos: {
  dia: '2026-01-06', desde: '2026-01-05', colocado: 870, vale: 900, resumo: resumo(ganho(30, 3.45)),
  dias: [{ data: '2026-01-05', ganho: ganho(-10, -1.15) }, { data: '2026-01-06', ganho: ganho(30, 3.45) }], meses: [{ mes: '2026-01', ganho: ganho(20, 2.3) }],
  porAtivo: [{ ticker: 'EXMP3', resumo: resumo(ganho(-3, -1)), desde: '2026-01-05', recebido: 0, dias: [{ data: '2026-01-05', ganho: ganho(1, 1) }, { data: '2026-01-06', ganho: ganho(-3, -1) }] },
    { ticker: 'FICT11', resumo: resumo(ganho(5, 2)), desde: '2026-01-05', recebido: 4.8, dias: [] }] } }
const servidor = setupServer(
  http.get(`${A}/painel`, ({ request }) => {
    const data = new URL(request.url).searchParams.get('data')
    return HttpResponse.json(data ? { ...atual, data, valor: 850 } : atual)
  }),
  http.get(`${A}/operacoes`, () => HttpResponse.json(operacoes)),
  http.get(`${A}/proventos`, () => HttpResponse.json([{ id: 1, data: '2026-01-15', ticker: 'FICT11', tipo: 'Rendimento', valor: 4.8 }])),
  http.get(`${A}/ganhos`, () => HttpResponse.json(ganhos)),
  http.get(`${A}/renda-fixa`, () => HttpResponse.json({ ligada: false, total: 0, dia: null, ganhoDia: 0, ganhoMes: 0, dias: [], meses: [], aplicacoes: [] })),
  http.get(`${A}/evolucao`, ({ request }) => {
    const q = new URL(request.url).searchParams
    return HttpResponse.json({ datas: ['2026-01-05', '2026-01-06'], valor: [870, 900], colocado: [870, 870], comparado: q.get('comparar') === 'cdi' ? [870, 871] : null, semPreco: [] })
  }),
  http.get(`${A}/ativos/:ticker/precos`, () => HttpResponse.json({ precos: {
    datas: ['2026-01-04', '2026-01-06'], precos: [30, 33], maxima12m: 40, minima12m: 20, meses: [{ mes: '2025-12', pct: -2 }, { mes: '2026-01', pct: 10 }] } })),
  http.get(`${A}/corretora/diferencas`, () => HttpResponse.json([])),
  http.get(`${A}/rentabilidade`, () => HttpResponse.json({ rentabilidade: null, semPreco: [] })),
  http.get(`${A}/atualizacoes`, () => HttpResponse.json({ precos: null, rendimentos: null, tesouro: null, rendimentosLigados: false, claude: null })),
  http.get(`${A}/comparacao`, () => HttpResponse.json({ comparacao: { data: '2026-01-06', desde: '2026-01-05', carteira: 34.8, cdi: 20, ibovespa: null } })),
)
beforeAll(() => servidor.listen({ onUnhandledFrame: 'error' }))
afterAll(() => servidor.close())
afterEach(() => servidor.resetHandlers())
beforeEach(() => {
  atual = painel(); enviados = []
  // Os testes de tabela usam a lista. Os cartões têm o teste deles.
  localStorage.setItem('painel:ver-ativos', '"lista"')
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

test('visão geral: rentabilidade contra o CDI, com período', async () => {
  servidor.use(http.get(`${A}/rentabilidade`, () => HttpResponse.json({ semPreco: ['Tesouro Selic 2031'], rentabilidade: {
    datas: ['2025-12-31', '2026-05-29', '2026-12-31'], carteira: [0, 5, 8.9], cdi: [0, 6, 13.7], ganho: [0, 50, 89], vale: 1089 } })))
  const u = await abrir()
  const cartao = () => limpo(screen.getByRole('heading', { name: 'Rentabilidade' }).closest('section')!.textContent)
  await waitFor(() => expect(cartao()).toContain('R$ 1.089,00+R$ 89,00 +8,90%65% do CDI'))
  expect(cartao()).toContain('fora da conta: Tesouro Selic 2031')
  await u.click(within(screen.getByRole('group', { name: 'Período da rentabilidade' })).getByRole('button', { name: '6 meses' }))
  expect(cartao()).toContain('+R$ 39,00 +3,71%51% do CDI')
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
  expect(cartao('Rendimentos recebidos')).toContain('Histórico')
})

test('rendimentos: mostra o que caiu, sem virar média por mês', async () => {
  const p = { data: `${hojeEmSaoPaulo().slice(0, 8)}01`, ticker: 'FICT11', tipo: 'Rendimento' }
  servidor.use(http.get(`${A}/proventos`, () => HttpResponse.json([{ ...p, id: 1, valor: 2.5 }, { ...p, id: 2, valor: 14.5 }])))
  await abrir()
  const cartao = screen.getByRole('heading', { name: 'Rendimentos recebidos' }).closest('section')!
  expect(limpo(cartao.querySelector('.destaque')!.textContent)).toBe('R$ 17,00')
  expect(cartao).toHaveTextContent('nos últimos 12 meses')
})

test('sem preço de algum ativo, não compara com o CDI', async () => {
  servidor.use(http.get(`${A}/comparacao`, () => HttpResponse.json({ comparacao: null })))
  await abrir()
  expect(await screen.findByText('Aparece quando todos os seus ativos tiverem preço gravado.')).toBeInTheDocument()
})

test('ganhos: resumo, por dia e por mês', async () => {
  const u = await abrir('#/ativos')
  const cartao = (await screen.findByRole('heading', { name: 'Quanto você ganhou' })).closest('section')!
  await waitFor(() => expect(limpo(cartao.textContent)).toContain('Você colocouR$ 870,00vale R$ 900,00No dia 06/01+R$ 30,00+3,45%'))
  expect(limpo(cartao.querySelector('.leitura')!.textContent)).toBe('Média de +R$ 10,00 por dia nos últimos 2 pregões')
  await u.click(within(cartao).getByRole('button', { name: /05\/01\/2026/ }))
  expect(limpo(cartao.querySelector('.leitura')!.textContent)).toBe('05/01/2026: −R$ 10,00 (−1,15%)')
  await u.click(within(cartao).getByRole('button', { name: 'Por mês' }))
  expect(limpo(cartao.querySelector('.leitura')!.textContent)).toBe('Média de +R$ 20,00 por mês no primeiro mês')
})

test('quanto cada ativo rendeu no dia', async () => {
  const u = await abrir('#/ativos')
  await u.click(await screen.findByRole('button', { name: 'No dia' }))
  expect(limpo(screen.getByRole('heading', { name: 'Quanto cada um rendeu' }).closest('section')!.textContent)).toContain('FICT11+2,0%+R$ 5,00EXMP3−1,0%−R$ 3,00')
})

const rendaFixa = { ligada: true, total: 1500, dia: '2026-01-06', ganhoDia: 0.75, ganhoMes: 1.5, dias: [{ data: '2026-01-05', valor: 0.75 }, { data: '2026-01-06', valor: 0.75 }], meses: [{ mes: '2026-01', valor: 1.5 }],
  aplicacoes: [
    { id: 't', tipo: 'titulo', instituicao: 'Corretora X', nome: 'Tesouro Selic 2031', taxa: 'Selic + 0,08% ao ano', vencimento: '2031-03-01', valor: 1000, em: '2026-01-06', dia: '2026-01-05', ganhoDia: 0.5, ganhoMes: 1, ganhoAno: 1, ganhoTotal: 1, pct: { dia: 0.05, mes: 0.1, ano: 0.1, total: 0.1 }, dias: [], desde: '2026-01-04', percentualCdi: null, taxas: [], conferidoEm: null },
    { id: 'cofrinho:c:Viagem', tipo: 'cofrinho', instituicao: 'Banco X', nome: 'Cofrinho Viagem', taxa: null, vencimento: null, valor: 500, em: '2026-01-06', dia: '2026-01-06', ganhoDia: 0.25, ganhoMes: 0.5, ganhoAno: 0.5, ganhoTotal: 0.5, pct: null, dias: [], desde: '2026-01-04', percentualCdi: 100, taxas: [], conferidoEm: null }] }

test('renda fixa: mostra onde está o dinheiro, avisa da taxa suposta e corrige o cofrinho', async () => {
  let enviado: unknown
  servidor.use(http.get(`${A}/renda-fixa`, () => HttpResponse.json(rendaFixa)),
    http.post(`${A}/renda-fixa/conferidos`, async ({ request }) => { enviado = await request.json(); return new HttpResponse(null, { status: 204 }) }))
  const u = await abrir('#/renda-fixa')
  expect(await screen.findByText('Corretora X, Selic + 0,08% ao ano, vence em 01/03/2031')).toBeInTheDocument()
  expect(limpo(document.querySelector('.resumo-ganhos')!.textContent)).toBe('Você temR$ 1.500,00No dia 06/01+R$ 0,75Neste mês+R$ 1,50')
  expect(screen.getByText('Banco X, 100% do CDI, suposto')).toBeInTheDocument()
  await u.click(screen.getByRole('button', { name: 'Corrigir Cofrinho Viagem' }))
  const enviar = () => u.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Corrigir Cofrinho Viagem' }))
  await u.type(screen.getByLabelText(/do CDI/), 'cento')
  await enviar()
  expect(await screen.findByText(/Não entendi “cento”/)).toBeInTheDocument()
  expect(enviado).toBeUndefined()
  await u.clear(screen.getByLabelText(/do CDI/))
  await u.type(screen.getByLabelText(/do CDI/), '120')
  await u.type(screen.getByLabelText(/Até que valor/), '10.000')
  await enviar()
  await waitFor(() => expect(enviado).toEqual({ aplicacao: 'cofrinho:c:Viagem', valor: null, percentualCdi: 120, limite: 10000, desde: null }))
})

test('renda fixa: mostra a taxa de hoje e a que ainda vai começar', async () => {
  const taxas = [{ desde: null, percentual: 140, limite: 2000 }, { desde: '2999-01-01', percentual: 100, limite: null }]
  servidor.use(http.get(`${A}/renda-fixa`, () => HttpResponse.json({ ...rendaFixa, aplicacoes: [{ ...rendaFixa.aplicacoes[1], percentualCdi: 140, taxas }] })))
  await abrir('#/renda-fixa')
  const item = (await screen.findByText('Cofrinho Viagem')).closest('li')!
  expect(limpo(item.textContent)).toContain('Banco X, 140% do CDI até R$ 2.000,00, 100% do CDI a partir de 01/01/2999')
  expect(item.textContent).not.toContain('não informa a taxa')
})

test('ativos: cartão com tudo de cada um, em ordem', async () => {
  localStorage.removeItem('painel:ver-ativos')
  servidor.use(http.get(`${A}/renda-fixa`, () => HttpResponse.json(rendaFixa)))
  const u = await abrir('#/ativos')
  await screen.findByText('Tesouro Selic 2031', { selector: '.cartao-ativo b' })
  await screen.findByText('Rendimentos recebidos')
  const cartoes = () => [...document.querySelectorAll('.cartao-ativo')].map(c => limpo(c.textContent))
  const nomes = () => [...document.querySelectorAll('.cartao-ativo header a b')].map(b => b.textContent)
  expect(nomes()).toEqual(['Tesouro Selic 2031', 'FICT11', 'Cofrinho Viagem', 'EXMP3'])
  const exmp3 = cartoes()[3]
  expect(exmp3).toContain('R$ 330,0014% do total')
  expect(exmp3).toContain('Em 06/01−R$ 3,00−1,00%No mês+R$ 20,00+2,30%No ano+R$ 20,00+2,30%Resultado total+R$ 30,00+10,00%')
  expect(exmp3).toContain('Quantidade10Preço médioR$ 30,00Preço atualR$ 33,00Você colocouR$ 300,00Primeira compra05/01/2026')
  expect(cartoes()[0]).toContain('Em 05/01+R$ 0,50+0,05%')
  expect(cartoes()[0]).toContain('TaxaSelic + 0,08% ao anoVencimento01/03/2031')
  expect(cartoes()[2]).toContain('Rende100% do CDI')

  await u.selectOptions(screen.getByLabelText('Ordenar por'), 'Rendeu mais no dia')
  expect(nomes()).toEqual(['FICT11', 'Tesouro Selic 2031', 'Cofrinho Viagem', 'EXMP3'])
  await u.click(screen.getByRole('button', { name: 'Lista' }))
  expect(screen.getByRole('rowheader', { name: /EXMP3/ })).toBeInTheDocument()
})

test('ativos: avisa quando a corretora mostra outra quantidade', async () => {
  servidor.use(http.get(`${A}/corretora/diferencas`, () => HttpResponse.json([{ ticker: 'EXMP3', noPainel: 10, naCorretora: 11, em: '2026-01-06' }])))
  await abrir('#/ativos')
  expect((await screen.findByText(/na corretora em/)).textContent).toBe('EXMP3: 11 na corretora em 06/01 e 10 aqui.')
})

test('a tela aberta se atualiza sozinha', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setInterval', 'clearInterval'] })
  try {
    await abrir()
    atual = painel({ valor: 950 })
    vi.advanceTimersByTime(5 * 60_000)
    await waitFor(() => expect(limpo(document.querySelector('.total')!.textContent)).toBe('R$ 950,00'))
  } finally { vi.useRealTimers() }
})

test('ativos: soma a renda fixa nos ganhos, na tabela e na divisão', async () => {
  servidor.use(http.get(`${A}/renda-fixa`, () => HttpResponse.json(rendaFixa)))
  const u = await abrir('#/ativos')
  expect(await screen.findByRole('rowheader', { name: /Tesouro Selic 2031/ })).toBeInTheDocument()
  const cartao = () => limpo(document.querySelector('.resumo-ganhos')!.textContent)
  // 30 da bolsa mais 0,75 da renda fixa em 06/01.
  expect(cartao()).toContain('Você temR$ 2.400,00R$ 900,00 na bolsaNo dia 06/01+R$ 30,75')
  await u.click(within(screen.getByRole('group', { name: 'Ganhos de' })).getByRole('button', { name: 'Renda fixa' }))
  expect(cartao()).toContain('Você temR$ 1.500,00No dia 06/01+R$ 0,75')
  await u.click(within(screen.getByRole('group', { name: 'Ganhos de' })).getByRole('button', { name: 'Bolsa' }))
  expect(cartao()).toContain('Você colocouR$ 870,00')

  await u.click(within(screen.getByRole('group', { name: 'Tipo de ativo' })).getByRole('button', { name: 'Renda fixa' }))
  expect(screen.queryByRole('rowheader', { name: /EXMP3/ })).not.toBeInTheDocument()
  await u.click(within(screen.getByRole('group', { name: 'Dividir por' })).getByRole('button', { name: 'Tipo' }))
  expect(limpo(screen.getByRole('heading', { name: 'Divisão' }).closest('section')!.textContent)).toMatch(/Renda fixaR\$ 1\.500,006[23]%/)
})

test('ativos: com a bolsa toda desligada, a renda fixa continua aparecendo', async () => {
  atual = painel({ posicoes: [], desligados: ['EXMP3', 'FICT11'] })
  servidor.use(http.get(`${A}/renda-fixa`, () => HttpResponse.json(rendaFixa)), http.get(`${A}/ganhos`, () => HttpResponse.json({ ganhos: null, semPreco: [] })))
  await abrir('#/ativos')
  expect(await screen.findByRole('rowheader', { name: /Tesouro Selic 2031/ })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: /Evolução/ })).not.toBeInTheDocument()
})

test('configurações: perfil e investimentos desligados', async () => {
  const lista = [{ id: 'EXMP3', grupo: 'bolsa', nome: 'EXMP3', detalhe: 'Empresa Exemplo', valor: 330, ligado: true }, { id: 'c', grupo: 'renda fixa', nome: 'Saldo em conta', detalhe: 'Banco X', valor: 70, ligado: false }]
  servidor.use(http.get(`${A}/investimentos`, () => HttpResponse.json(lista)), http.post(`${A}/investimentos/escolhas`, async ({ request }) => {
    const e = await request.json() as { id: string; ligado: boolean }
    enviados.push(e)
    lista.find(i => i.id === e.id)!.ligado = e.ligado
    atual = painel({ posicoes: [], desligados: ['EXMP3'] })
    return new HttpResponse(null, { status: 204 })
  }))
  const u = await abrir()
  await u.click(screen.getByRole('link', { name: 'Configurações' }))
  await u.type(screen.getByLabelText('Como quer ser chamado'), 'Fulana de Tal')
  expect(screen.getByRole('link', { name: 'Configurações' })).toHaveTextContent('FTFulana de Tal')
  expect(limpo((await screen.findByText(/^R\$\s330,00 de/)).textContent)).toBe('R$ 330,00 de R$ 400,00')
  expect(screen.getByRole('switch', { name: 'Saldo em conta, Banco X' })).not.toBeChecked()

  await u.click(screen.getByRole('switch', { name: 'EXMP3, Empresa Exemplo' }))
  await waitFor(() => expect(screen.getByRole('switch', { name: 'EXMP3, Empresa Exemplo' })).not.toBeChecked())
  expect(enviados).toEqual([{ id: 'EXMP3', ligado: false }])
  await u.click(screen.getByRole('link', { name: 'Visão geral' }))
  expect(await screen.findByRole('heading', { name: 'Seus ativos da bolsa estão desligados' })).toBeInTheDocument()
})

test('renda fixa: sem as chaves, explica como conectar', async () => {
  servidor.use(http.get(`${A}/renda-fixa`, () => HttpResponse.json({ ...rendaFixa, ligada: false, aplicacoes: [] })))
  await abrir('#/renda-fixa')
  expect(await screen.findByRole('heading', { name: 'Conecte seus bancos' })).toBeInTheDocument()
})

const gastos = {
  ligado: true, instituicoes: ['Banco X'], mes: { mes: '2026-01', entrou: 1000, gastou: 250, guardou: 300, sobrou: 750 },
  meses: [{ mes: '2025-12', entrou: 800, gastou: 900, guardou: -50, sobrou: -100 }, { mes: '2026-01', entrou: 1000, gastou: 250, guardou: 300, sobrou: 750 }],
  categorias: [{ categoria: 'Mercado', valor: 200, vezes: 1, antes: 150, limite: 180 }, { categoria: 'Lazer', valor: 50, vezes: 1, antes: 0, limite: null }, { categoria: 'Viagem', valor: 0, vezes: 0, antes: 80, limite: null }],
  ritmo: { atual: [0, 50, 250], anterior: Array.from({ length: 31 }, (_, i) => i * 30) }, cartoes: [{ instituicao: 'Banco X', usado: 500, limite: 2000, vencimento: null }],
  fixas: [{ descricao: 'Assinatura Y', categoria: 'Assinaturas e apps', valor: 20, dia: 5, ultima: '2026-01-05' }],
  movimentos: [
    { id: 'a', data: '2026-01-03', descricao: 'Mercadinho', tipo: 'gasto', valor: 200, categoria: 'Mercado', cartao: true }, { id: 'b', data: '2026-01-02', descricao: 'Cinema', tipo: 'gasto', valor: 50, categoria: 'Lazer', cartao: false },
    { id: 'c', data: '2026-01-01', descricao: 'Pix recebido', tipo: 'entrada', valor: 1000, categoria: null, cartao: false }],
  opcoes: ['Mercado', 'Lazer', 'Viagem'],
}

test('gastos: resumo, filtro por categoria, limite e correção de categoria', async () => {
  const enviados: unknown[] = []
  const pedidos: string[] = []
  const anotar = async ({ request }: { request: Request }) => { enviados.push(await request.json()); return new HttpResponse(null, { status: 204 }) }
  servidor.use(http.get(`${A}/gastos`, ({ request }) => { pedidos.push(new URL(request.url).search); return HttpResponse.json(gastos) }), http.post(`${A}/gastos/limites`, anotar), http.post(`${A}/gastos/categorias`, anotar))
  const u = await abrir('#/gastos')
  await screen.findByRole('heading', { name: /janeiro de 2026/i })
  expect(limpo(document.querySelector('.resumo-ganhos')!.textContent)).toBe('EntrouR$ 1.000,00GastouR$ 250,00SobrouR$ 750,0075% do que entrouGuardouR$ 300,00')
  expect(screen.getByRole('button', { name: 'Limite de Mercado' })).toHaveTextContent(/Passou R\$\s20,00 do limite/)
  expect(screen.getByText('comparado com dezembro')).toBeInTheDocument()
  expect(screen.getByText(/R\$\s50,00 a mais/)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Viagem' })).not.toBeInTheDocument()

  expect(screen.getByRole('img', { name: 'Gastos por categoria: Mercado 80%, Lazer 20%' })).toBeInTheDocument()
  expect(limpo(screen.getByRole('heading', { name: 'Gastos de janeiro' }).closest('section')!.textContent)).toContain('R$ 250no mês')
  await u.click(screen.getByRole('button', { name: 'Lazer' }))
  expect(screen.queryByText('Mercadinho')).not.toBeInTheDocument()
  await u.click(screen.getByRole('button', { name: 'Tirar filtro: Lazer' }))
  await u.selectOptions(screen.getByLabelText('Categoria de Mercadinho'), 'Lazer')
  await waitFor(() => expect(enviados).toEqual([{ lancamento: 'a', categoria: 'Lazer' }]))

  await u.click(screen.getByRole('button', { name: 'Limite de Lazer' }))
  await u.type(screen.getByLabelText('Limite por mês'), '1.200,50')
  await u.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Salvar limite' }))
  await waitFor(() => expect(enviados[1]).toEqual({ categoria: 'Lazer', valor: 1200.5 }))

  await u.click(screen.getByRole('button', { name: /^dezembro de 2025/ }))
  await waitFor(() => expect(pedidos.at(-1)).toBe('?mes=2025-12'))
})

test('gastos: sem as chaves, explica como conectar', async () => {
  servidor.use(http.get(`${A}/gastos`, () => HttpResponse.json({ ...gastos, ligado: false, mes: null, meses: [], movimentos: [] })))
  await abrir('#/gastos')
  expect(await screen.findByRole('heading', { name: 'Conecte seu banco' })).toBeInTheDocument()
})

test('ganhos: avisa quando não há preço', async () => {
  servidor.use(http.get(`${A}/ganhos`, () => HttpResponse.json({ ganhos: null, semPreco: ['EXMP3'] })))
  await abrir('#/ativos')
  expect(await screen.findByText(/Não consegui buscar os preços agora/)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'No dia' })).not.toBeInTheDocument()
})

test('ativos: evolução com comparação, divisão e quanto cada um rendeu', async () => {
  const u = await abrir('#/ativos')
  expect(limpo((await screen.findByText(/^Em 06\/01\/2026: vale/)).textContent)).toBe('Em 06/01/2026: vale R$ 900,00, com R$ 870,00 colocados (+R$ 30,00).')
  await u.click(screen.getByRole('button', { name: 'CDI' }))
  await waitFor(() => expect(limpo(screen.getByText(/^Em 06\/01\/2026: vale/).textContent)).toContain('No CDI, seriam R$ 871,00.'))
  await u.click(screen.getByRole('button', { name: 'Ouro' }))
  expect(await screen.findByText('Sem dados do Ouro desde a sua primeira compra.')).toBeInTheDocument()
  expect(screen.getByRole('img', { name: /Divisão da carteira/ })).toBeInTheDocument()
  expect(limpo(screen.getByRole('heading', { name: 'Quanto cada um rendeu' }).closest('section')!.textContent)).toContain('EXMP3+10,0%+R$ 30,00FICT110,0%')
})

test('um ativo: preço com as compras marcadas, faixa do ano e mês a mês', async () => {
  servidor.use(http.get(`${A}/ativos/EXMP3`, () => HttpResponse.json({ ticker: 'EXMP3', nome: 'Empresa Exemplo', classe: 'Ação', precos: [], proventos: [],
    operacoes: [{ id: 1, data: '2026-01-05', ticker: 'EXMP3', tipo: 'compra', quantidade: 10, valor: 300 }] })))
  await abrir('#/ativos/EXMP3')
  expect(await screen.findByText('Compra de 10 em 05/01/2026')).toBeInTheDocument()
  expect(screen.getByText('Suas compras')).toBeInTheDocument()
  expect(screen.getByRole('img', { name: /está a 65% do caminho/ })).toBeInTheDocument()
  expect(limpo(screen.getByRole('heading', { name: 'Quanto EXMP3 rendeu em cada mês' }).closest('section')!.textContent)).toContain('janeiro de 2026+10,0%dezembro de 2025−2,0%')
})

test('um ativo sem preço na internet avisa e mostra o resto', async () => {
  servidor.use(http.get(`${A}/ativos/EXMP3/precos`, () => HttpResponse.json({ precos: null })),
    http.get(`${A}/ativos/EXMP3`, () => HttpResponse.json({ ticker: 'EXMP3', nome: 'Empresa Exemplo', classe: 'Ação', precos: [], proventos: [], operacoes: [] })))
  await abrir('#/ativos/EXMP3')
  expect(await screen.findByText('Não consegui buscar o preço deste ativo agora.')).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Quanto EXMP3 rendeu em cada mês' })).not.toBeInTheDocument()
})

test('mostra quando os preços foram atualizados e o que falhou', async () => {
  await abrir()
  const linha = await screen.findByText('Os preços ainda não foram atualizados')
  expect(linha.parentElement).toHaveTextContent('Seus bancos: desligados. Faltam as chaves da Pluggy no arquivo .env.')
  const responder = (em: string, erro: string | null) => {
    servidor.use(http.get(`${A}/atualizacoes`, () => HttpResponse.json({
      precos: { em, erro: null }, rendimentos: { em: null, erro }, tesouro: null, rendimentosLigados: true, claude: { ferramenta: 'registrar_fechamento', em: '2026-01-06T21:42:00Z' } })))
    fireEvent.focus(window) // a pessoa volta para a aba
  }
  responder('2026-01-06T21:42:00Z', 'A Pluggy recusou as chaves.')
  const falhou = await screen.findByText('Preços atualizados em 06/01/2026 às 18:42. Falhou agora: seus bancos')
  expect(falhou.parentElement).toHaveTextContent('ainda não atualizados. A Pluggy recusou as chaves.')
  expect(falhou.parentElement).toHaveTextContent('Claude: em 06/01/2026 às 18:42 (preços do dia).')
  responder(new Date().toISOString(), null)
  expect(await screen.findByText(/^Preços atualizados hoje às \d{2}:\d{2}$/)).toBeInTheDocument()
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

test('as movimentações abrem pelo botão da visão geral, não pelo menu', async () => {
  const u = await abrir()
  expect(within(screen.getByRole('navigation', { name: 'Páginas' })).queryByRole('link', { name: 'Movimentações' })).not.toBeInTheDocument()
  await u.click(screen.getByRole('link', { name: 'Movimentações' }))
  expect(await screen.findByRole('heading', { level: 1, name: 'Movimentações' })).toBeInTheDocument()
  await u.click(screen.getByRole('link', { name: 'Voltar à visão geral' }))
  expect(await screen.findByRole('heading', { level: 1, name: 'Visão geral' })).toBeInTheDocument()
})

test('página do ativo: preço, resultado e movimentações', async () => {
  servidor.use(http.get(`${A}/ativos/EXMP3`, () => HttpResponse.json({
    ticker: 'EXMP3', nome: 'Empresa Exemplo', classe: 'Ação', precos: [{ data: '2026-01-05', preco: 32 }, { data: '2026-01-06', preco: 33 }], operacoes, proventos: [],
  })))
  const u = await abrir()
  await u.click(screen.getAllByRole('link', { name: /EXMP3/ })[0])
  expect(await screen.findByRole('heading', { name: 'Empresa Exemplo' })).toBeInTheDocument()
  expect(limpo((await screen.findByText(/sobre o seu preço médio/)).textContent)).toBe('Em 06/01/2026: R$ 33,00, +10,0% sobre o seu preço médio')
  expect(limpo(screen.getByText(/Compra de 10 a/).textContent)).toBe('Compra de 10 a R$ 30,00')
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
