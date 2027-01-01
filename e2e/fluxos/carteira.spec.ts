import { diasAtras } from '../apoio/extrato-do-banco.ts'
import { cartao, expect, importarExtrato, linha, test } from '../apoio/painel.ts'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await importarExtrato(page)
  await expect(linha(page, 'EXMP3')).toBeVisible()
})

test('a visão geral divide por tipo, ordena e percorre o gráfico pelo teclado', async ({ page, mcp }) => {
  for (const [data, preco] of [['2026-01-19', 36], ['2026-01-20', 38]] as const)
    await mcp('registrar_fechamento', { data, cotacoes: [{ ticker: 'EXMP3', preco }, { ticker: 'FICT11', preco: 95 }] })
  await page.reload()
  await cartao(page, 'Divisão').getByRole('button', { name: 'Tipo' }).click()
  await expect(cartao(page, 'Divisão')).toContainText('Fundos imobiliários')
  await expect(cartao(page, 'Divisão')).toContainText('2tipos')

  const primeiro = page.getByRole('rowheader').first()
  const ordenar = page.getByRole('table').getByRole('button', { name: 'Ativo' })
  await ordenar.click()
  await expect(primeiro).toContainText('EXMP3')
  await ordenar.click()
  await expect(primeiro).toContainText('FICT11')

  const grafico = page.getByRole('img', { name: /Valor da carteira/ })
  await expect(page.getByText(/^Em 20\/01\/2026/)).toBeVisible()
  await grafico.press('ArrowLeft')
  await expect(page.getByText(/^Em 19\/01\/2026/)).toBeVisible()
})

test('ativos: busca, filtra por tipo e avisa quando nada combina', async ({ page }) => {
  await page.getByRole('link', { name: 'Ativos', exact: true }).click()
  await page.getByRole('button', { name: 'Fundos imobiliários' }).click()
  await expect(linha(page, 'FICT11')).toBeVisible()
  await expect(linha(page, 'EXMP3')).toHaveCount(0)
  await page.getByRole('button', { name: 'Todos', exact: true }).click()
  await page.getByLabel('Buscar ativo').fill('empresa')
  await expect(linha(page, 'EXMP3')).toBeVisible()
  await expect(linha(page, 'FICT11')).toHaveCount(0)
  await page.getByLabel('Buscar ativo').fill('nada parecido')
  await expect(page.getByText('Nenhum ativo da carteira combina com essa busca.')).toBeVisible()
})

test('ativos: avisa quando a corretora mostra outra quantidade', async ({ page, sql }) => {
  await sql(`INSERT INTO posicoes_na_corretora (ticker, quantidade, em) VALUES ('EXMP3', 16, $1)`, [diasAtras(0)])
  await page.getByRole('link', { name: 'Ativos', exact: true }).click()
  await expect(page.getByText(/16 na corretora em .* e 15 aqui/)).toBeVisible()
})

test('página de um ativo: excluir muda o saldo, desligado avisa e código errado oferece a volta', async ({ page }) => {
  await page.goto('/#/ativos/EXMP3')
  const fatos = page.locator('.fatos')
  await expect(fatos).toContainText('Você tem15')
  page.once('dialog', x => x.accept())
  await page.getByRole('button', { name: /^Excluir Venda de 5/ }).click()
  await expect(fatos).toContainText('Você tem20')

  await page.goto('/#/configuracoes')
  const chave = page.getByRole('switch', { name: /^EXMP3/ })
  await chave.click()
  await expect(chave).not.toBeChecked()
  await page.goto('/#/ativos/EXMP3')
  await expect(fatos).toContainText('Desligado')

  await page.goto('/#/ativos/NADA3')
  await expect(page.getByRole('alert')).toBeVisible()
  await page.getByRole('link', { name: 'Ver todos os ativos' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Ativos' })).toBeVisible()
})

test('com todos os ativos desligados, a visão geral mostra como religar', async ({ page }) => {
  await page.goto('/#/configuracoes')
  for (const nome of [/^EXMP3/, /^FICT11/]) {
    await page.getByRole('switch', { name: nome }).click()
    await expect(page.getByRole('switch', { name: nome })).not.toBeChecked()
  }
  await page.getByRole('link', { name: 'Visão geral' }).click()
  await expect(page.getByRole('heading', { name: 'Seus ativos da bolsa estão desligados' })).toBeVisible()
  await page.getByRole('main').getByRole('link', { name: 'configurações' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Configurações' })).toBeVisible()
})

test('o Claude registra um rendimento e exclui uma operação, e a página acompanha', async ({ page, mcp }) => {
  await mcp('registrar_provento', { data: '2026-01-21', ticker: 'EXMP3', tipo: 'Dividendo', valor: 7.89 })
  const venda = JSON.parse(await mcp('listar_operacoes', {})).find((o: { tipo: string }) => o.tipo === 'venda')
  await mcp('excluir_operacao', { id: venda.id })
  await page.goto('/#/movimentacoes')
  await page.reload()
  await expect(page.locator('.lista li').filter({ hasText: 'Dividendo' })).toContainText('R$ 7,89')
  await expect(page.getByRole('button', { name: /^Excluir Venda/ })).toHaveCount(0)
})
