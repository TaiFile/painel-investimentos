import { expect, importarExtrato, linha, registrar, test } from '../apoio/painel.ts'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await importarExtrato(page)
  await expect(linha(page, 'EXMP3')).toBeVisible()
  await page.getByRole('link', { name: 'Movimentações' }).click()
})

test('filtra por compras, vendas e rendimentos', async ({ page }) => {
  const itens = page.locator('.lista li')
  await expect(itens).toHaveCount(5)
  for (const [filtro, quantos] of [['Compras', 3], ['Vendas', 1], ['Rendimentos', 1], ['Tudo', 5]] as const) {
    await page.getByRole('button', { name: filtro, exact: true }).click()
    await expect(itens, filtro).toHaveCount(quantos)
  }
})

test('registra um rendimento, recusa o repetido e só exclui depois de confirmar', async ({ page }) => {
  const preencher = async () => {
    await page.getByRole('button', { name: 'Registrar rendimento' }).click()
    const d = page.getByRole('dialog')
    await d.getByLabel('Ativo').selectOption('EXMP3')
    await d.getByLabel('Tipo').selectOption('Dividendo')
    await d.getByLabel('Data').fill('2026-01-20')
    await d.getByLabel('Valor recebido').fill('12,34')
    await d.getByRole('button', { name: 'Registrar rendimento' }).click()
    return d
  }
  await expect(await preencher()).toHaveCount(0)
  const item = page.locator('.lista li').filter({ hasText: 'Dividendo' })
  await expect(item).toContainText('R$ 12,34')

  const d = await preencher()
  await expect(d.getByRole('alert')).toContainText('já está registrado')
  await d.getByRole('button', { name: 'Cancelar' }).click()

  page.once('dialog', x => x.dismiss())
  await item.getByRole('button', { name: /^Excluir/ }).click()
  await expect(item).toHaveCount(1)
  page.once('dialog', x => x.accept())
  await item.getByRole('button', { name: /^Excluir/ }).click()
  await expect(item).toHaveCount(0)
})

test('compra repetida só entra depois de confirmar que foram duas', async ({ page }) => {
  const d = await registrar(page, { ativo: 'EXMP3', data: '2026-01-08', quantidade: '10', preco: '40,00' })
  await expect(d.getByRole('alert')).toContainText('Já existe')
  await d.getByLabel('Foram mesmo duas operações iguais').check()
  await d.getByRole('button', { name: 'Registrar operação' }).click()
  await expect(d).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Excluir Compra de 10 a R$ 40,00 de EXMP3' })).toHaveCount(2)
})

test('a importação mostra o que ficou de fora, e um arquivo errado não muda nada', async ({ page }) => {
  await importarExtrato(page)
  await page.getByText(/linhas? ficaram de fora/).click()
  await expect(page.getByText('Tesouro Selic')).toBeVisible()
  await page.getByLabel('Importar extrato da B3').setInputFiles({ name: 'errado.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from('isto não é uma planilha') })
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.locator('.lista li')).toHaveCount(5)
})
