import { gravarGastos, gravarRendaFixa } from '../apoio/extrato-do-banco.ts'
import { expect, importarExtrato, linha, test } from '../apoio/painel.ts'

const PAGINAS = ['Visão geral', 'Ativos', 'Renda fixa', 'Gastos', 'Notícias', 'Ferramentas', 'Configurações']

test('o menu abre todas as páginas, e o voltar do navegador funciona', async ({ page }) => {
  await page.goto('/')
  const menu = page.getByRole('navigation', { name: 'Páginas' })
  const titulo = page.getByRole('heading', { level: 1 })
  for (const nome of PAGINAS) {
    await menu.getByRole('link', { name: nome, exact: true }).click()
    await expect(titulo).toHaveText(nome)
    await expect(menu.getByRole('link', { name: nome, exact: true })).toHaveAttribute('aria-current', 'page')
  }
  await page.goBack()
  await expect(titulo).toHaveText('Ferramentas')
  await page.goto('/#/nao-existe')
  await expect(titulo).toHaveText('Visão geral')
})

test('o tema e o nome continuam após recarregar', async ({ page }) => {
  await page.goto('/#/configuracoes')
  const fundo = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor)
  const antes = await fundo()
  await page.getByRole('button', { name: /^Usar tema/ }).click()
  await expect.poll(fundo).not.toBe(antes)
  const depois = await fundo()
  await page.getByLabel('Como quer ser chamado').fill('Fulana de Tal')
  await page.reload()
  await expect(page.getByRole('link', { name: 'Configurações', exact: true })).toContainText('FTFulana de Tal')
  expect(await fundo()).toBe(depois)
})

test('com a API fora do ar, explica e recupera ao tentar de novo', async ({ page }) => {
  await page.route('**/api/painel', r => r.abort())
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('O servidor do painel não respondeu')
  await page.unroute('**/api/painel')
  await page.getByRole('button', { name: 'Tentar de novo' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Visão geral' })).toBeVisible()
})

test('se a API cair com a página aberta, avisa e mantém o que já estava na tela', async ({ page }) => {
  await page.goto('/')
  await importarExtrato(page)
  await expect(linha(page, 'EXMP3')).toBeVisible()
  await page.route('**/api/painel', r => r.abort())
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(page.getByRole('alert')).toContainText('O servidor do painel não respondeu')
  await expect(linha(page, 'EXMP3')).toBeVisible()
})

test('no celular, as páginas com dados não passam da largura', async ({ page, sql }) => {
  await gravarGastos(sql)
  await gravarRendaFixa(sql)
  await page.setViewportSize({ width: 375, height: 740 })
  await page.goto('/')
  await importarExtrato(page)
  const prontas = [
    ['ativos', page.getByRole('heading', { name: /^Meus ativos/ })], ['ativos/EXMP3', page.getByRole('heading', { name: 'Movimentações' })],
    ['renda-fixa', page.getByText('Onde está o seu dinheiro')], ['gastos', page.getByText('Contas que se repetem')],
    ['configuracoes', page.getByRole('switch', { name: /^EXMP3/ })], ['movimentacoes', page.getByRole('button', { name: 'Registrar rendimento' })],
  ] as const
  for (const [rota, pronta] of prontas) {
    await page.goto(`/#/${rota}`)
    await expect(pronta, rota).toBeVisible()
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth), { message: rota }).toBeLessThanOrEqual(375)
  }
})
