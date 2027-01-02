import { expect, importarExtrato, linha, test } from '../apoio/painel.ts'

test('desligar um investimento tira ele do painel, e ligar traz de volta', async ({ page }) => {
  await page.goto('/')
  await importarExtrato(page)
  await page.getByRole('link', { name: 'Ativos', exact: true }).click()
  await expect(linha(page, 'EXMP3')).toBeVisible()

  await page.getByRole('link', { name: 'Configurações', exact: true }).click()
  const chave = page.getByRole('switch', { name: /^EXMP3/ })
  await chave.click()
  await expect(chave).not.toBeChecked()
  await page.getByRole('link', { name: 'Ativos', exact: true }).click()
  await expect(page.getByRole('table')).toBeVisible()
  await expect(linha(page, 'EXMP3')).toHaveCount(0)

  await page.getByRole('link', { name: 'Configurações', exact: true }).click()
  await chave.click()
  await expect(chave).toBeChecked()
  await page.getByRole('link', { name: 'Ativos', exact: true }).click()
  await expect(linha(page, 'EXMP3')).toBeVisible()
})
