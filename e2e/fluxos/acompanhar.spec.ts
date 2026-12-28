import { expect, importarExtrato, test } from '../apoio/painel.ts'

test.beforeEach(async ({ page, mcp }) => {
  await page.goto('/')
  await importarExtrato(page)
  await mcp('registrar_fechamento', { data: '2026-01-19', cotacoes: [{ ticker: 'EXMP3', preco: 36 }, { ticker: 'FICT11', preco: 95 }] })
  await page.reload()
})

test('meta mostra quanto falta para o valor da carteira', async ({ page }) => {
  await page.getByRole('link', { name: 'Metas' }).click()
  await page.getByRole('button', { name: 'Criar meta' }).click()
  const d = page.getByRole('dialog')
  await d.getByLabel('Nome').fill('Primeiros 2 mil')
  await d.getByLabel('Valor da carteira').fill('2.000')
  await d.getByRole('button', { name: 'Criar meta' }).click()
  await expect(page.getByRole('progressbar', { name: 'Primeiros 2 mil' })).toHaveAttribute('aria-valuenow', '55')
  await expect(page.getByText('Faltam R$ 890,00.')).toBeVisible()
})

test('esconder valores vale em todas as páginas e continua após recarregar', async ({ page }) => {
  await page.getByRole('button', { name: 'Esconder valores' }).click()
  for (const pagina of ['Visão geral', 'Ativos', 'Rendimentos', 'Movimentações']) {
    await page.getByRole('link', { name: pagina }).click()
    await expect(page.getByRole('heading', { level: 1, name: pagina })).toBeVisible()
    await expect(page.getByRole('main')).toContainText('R$ ••••')
    await expect(page.getByRole('main')).not.toContainText('1.110,00')
  }
  await page.reload()
  await expect(page.getByRole('button', { name: 'Mostrar valores' })).toBeVisible()
})

test('no celular, todas as páginas abrem pelo menu e nada passa da largura', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 })
  for (const pagina of ['Visão geral', 'Ativos', 'Rendimentos', 'Análise', 'Metas', 'Movimentações']) {
    await page.getByRole('link', { name: pagina }).click()
    await expect(page.getByRole('heading', { level: 1, name: pagina })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth), pagina).toBeLessThanOrEqual(375)
  }
})
