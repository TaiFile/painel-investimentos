import { expect, importarExtrato, linha, test } from '../apoio/painel.ts'

test('carteira vazia: importar o extrato da B3 monta as posições e não duplica ao repetir', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Sua carteira ainda está vazia' })).toBeVisible()
  await importarExtrato(page)

  // 10 a R$ 30 + 10 a R$ 40, menos 5 vendidas: sobram 15 com preço médio de R$ 35.
  await expect(linha(page, 'EXMP3')).toContainText('15 × R$ 35,00')
  await expect(linha(page, 'FICT11')).toContainText('6 × R$ 95,00')
  await expect(page.getByText('Tesouro Selic')).toHaveCount(0)

  await page.getByRole('link', { name: 'Movimentações' }).click()
  await importarExtrato(page)
  await expect(page.getByText('0 lançamentos novos. 5 já existiam.')).toBeVisible()
  await page.getByRole('link', { name: 'Ativos' }).click()
  await expect(linha(page, 'EXMP3')).toContainText('15 × R$ 35,00')
})
