import { expect, importarExtrato, linha, registrar, test } from '../apoio/painel.ts'

test('compra muda o preço médio, venda acima do saldo é recusada e exclusão desfaz', async ({ page }) => {
  await page.goto('/')
  await importarExtrato(page)
  await page.getByRole('link', { name: 'Ativos' }).click()

  await registrar(page, { ativo: 'exmp3', data: '2026-01-20', quantidade: '15', preco: '45,00' })
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(linha(page, 'EXMP3')).toContainText('30 × R$ 40,00')

  const d = await registrar(page, { tipo: 'Venda', ativo: 'EXMP3', data: '2026-01-21', quantidade: '31', preco: '45,00' })
  await expect(d.getByRole('alert')).toContainText('só havia 30')
  await d.getByRole('button', { name: 'Cancelar' }).click()
  await expect(linha(page, 'EXMP3')).toContainText('30 × R$ 40,00')

  await page.getByRole('link', { name: 'Visão geral' }).click()
  await page.getByRole('link', { name: 'Movimentações' }).click()
  page.once('dialog', x => x.accept())
  await page.getByRole('button', { name: /Excluir Compra de 15/ }).click()
  await expect(page.getByRole('button', { name: /Excluir Compra de 15/ })).toHaveCount(0)
  await page.getByRole('link', { name: 'Ativos' }).click()
  await expect(linha(page, 'EXMP3')).toContainText('15 × R$ 35,00')
})
