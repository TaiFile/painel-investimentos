import { expect, importarExtrato, linha, test } from '../apoio/painel.ts'

const fechamento = (data: string, exmp: [number, number], fict: [number, number]) => ({
  data, ibovespaPct: 0.5,
  cotacoes: [{ ticker: 'EXMP3', preco: exmp[0], precoAnterior: exmp[1] }, { ticker: 'FICT11', preco: fict[0], precoAnterior: fict[1] }],
  resumo: { destaques: [{ titulo: 'Empresa Exemplo', texto: `Resumo de ${data}.` }] },
})

test('o que o Claude grava pelo MCP aparece na página, e o segundo dia abre o gráfico', async ({ page, mcp }) => {
  await page.goto('/')
  await importarExtrato(page)
  await expect(page.getByText('Ainda não há preços gravados')).toBeVisible()
  await expect(page.getByText('Os preços ainda não foram atualizados')).toBeVisible()

  await mcp('registrar_fechamento', fechamento('2026-01-19', [36, 35], [95, 95]))
  await page.evaluate(() => window.dispatchEvent(new Event('focus'))) // a pessoa volta para a aba
  await expect(page.locator('.total')).toHaveText('R$ 1.110,00') // 15 × 36 + 6 × 95
  await expect(page.getByText('Resumo de 2026-01-19.')).toBeVisible()
  await page.getByLabel('O que é atualizado sozinho?').click()
  await expect(page.getByText(/Claude: hoje às .* \(preços do dia\)/)).toBeVisible()
  await expect(page.getByText('+R$ 15,00 (+1,37%)')).toBeVisible()
  await expect(page.getByRole('img', { name: /Valor da carteira/ })).toHaveCount(0)

  await mcp('registrar_fechamento', fechamento('2026-01-20', [38, 36], [96, 95]))
  await page.reload()
  await expect(page.locator('.total')).toHaveText('R$ 1.146,00')
  await expect(page.getByRole('img', { name: /Valor da carteira/ })).toBeVisible()
  await page.getByRole('button', { name: 'Comparar com o Ibovespa' }).click()
  await expect(page.getByText(/carteira \+3,24%, Ibovespa \+0,50%/)).toBeVisible()

  await page.getByRole('button', { name: 'Ver o dia gravado anterior' }).click()
  await expect(page.locator('.total')).toHaveText('R$ 1.110,00')
})

test('compra informada ao Claude entra na carteira', async ({ page, mcp }) => {
  await mcp('registrar_operacao', { data: '2026-01-05', ticker: 'NOVA3', nome: 'Empresa Nova', tipo: 'compra', quantidade: 2, precoUnitario: 10 })
  await page.goto('/#/ativos')
  await expect(linha(page, 'NOVA3')).toContainText('2 × R$ 10,00')
})
