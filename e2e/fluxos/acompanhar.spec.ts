import { expect, importarExtrato, test } from '../apoio/painel.ts'

test.beforeEach(async ({ page, mcp }) => {
  await page.goto('/')
  await importarExtrato(page)
  await mcp('registrar_fechamento', { data: '2026-01-19', cotacoes: [{ ticker: 'EXMP3', preco: 36 }, { ticker: 'FICT11', preco: 95 }] })
  await page.reload()
})

test('a visão geral soma o ganho e aponta quem ajudou', async ({ page }) => {
  // 15 × (36 − 35) no EXMP3, nada no FICT11 e R$ 5 de lucro na venda do extrato.
  const cartao = (titulo: string) => page.locator('section').filter({ has: page.getByRole('heading', { name: titulo }) })
  await expect(cartao('Seu resultado de verdade')).toContainText('Valorização do que você tem+R$ 15,00')
  await expect(cartao('Seu resultado de verdade')).toContainText('Vendas já feitas+R$ 5,00')
  await expect(cartao('Quem ajudou e quem atrapalhou').getByRole('listitem').first()).toContainText('EXMP3')
  await expect(cartao('Valeu a pena?')).toContainText('Sua carteira')
})

test('esconder valores vale em todas as páginas e continua após recarregar', async ({ page }) => {
  await page.getByRole('button', { name: 'Esconder valores' }).click()
  for (const pagina of ['Ativos', 'Visão geral', 'Movimentações']) {
    await page.getByRole('link', { name: pagina }).click()
    await expect(page.getByRole('heading', { level: 1, name: pagina })).toBeVisible()
    await expect(page.getByRole('main')).toContainText('R$ ••••')
    await expect(page.getByRole('main')).not.toContainText('1.110,00')
  }
  await page.reload()
  await expect(page.getByRole('button', { name: 'Mostrar valores' })).toBeVisible()
})

test('no celular, todas as páginas abrem e nada passa da largura', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 })
  for (const pagina of ['Ativos', 'Gastos', 'Visão geral', 'Movimentações']) {
    await page.getByRole('link', { name: pagina }).click()
    await expect(page.getByRole('heading', { level: 1, name: pagina })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth), pagina).toBeLessThanOrEqual(375)
  }
})
