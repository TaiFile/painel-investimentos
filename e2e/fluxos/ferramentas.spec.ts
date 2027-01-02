import { expect, test } from '../apoio/painel.ts'

// As fontes da internet são simuladas: o teste não pode falhar porque um site saiu do ar.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/taxas', r => r.fulfill({ json: { selic: 13.75, cdi: 13.65, ipca12m: 4.5 } }))
  await page.route('**/api/focus', r => r.fulfill({ json: { data: '2026-01-02', antigo: false, selic: [{ ano: 2090, valor: 13.75 }], ipca: [{ ano: 2090, valor: 4 }] } }))
  await page.route('**/api/noticias', r => r.fulfill({ json: { falhas: [], noticias: [
    { titulo: 'Bitcoin de exemplo', url: 'https://livecoins.com.br/exemplo/', publicadaEm: new Date().toISOString(), fonte: 'Livecoins', tema: 'bitcoin', ativos: [] },
  ] } }))
  await page.route('**/api/indices*', r => {
    const indice = { detalhe: '', unidade: 'reais', medida: 'em reais', grupo: 'mercado', atual: 10, data: '2026-01-06', antigo: false, desde: null, variacaoPct: 5, ultimaPct: 1, taxas: null, valores: [0, 8, 5] }
    return r.fulfill({ json: { periodo: '1a', datas: ['2025-01-06', '2025-07-06', '2026-01-06'], falhas: [], indices: [
      { ...indice, id: 'selic', nome: 'Selic' }, { ...indice, id: 'bitcoin', nome: 'Bitcoin', valores: [0, 40, 90], variacaoPct: 90 },
    ] } })
  })
  await page.route('**/api/comparativo*', r => {
    const o = { detalhe: '', ate: '2026-01-06' }
    return r.fulfill({ json: { datas: ['2025-01-06', '2025-07-06', '2026-01-06'], semDados: [], investimentos: [{ ...o, id: 'EXMP3', nome: 'EXMP3', niveis: [1, 1.1, 1.3] }],
      indices: [{ ...o, id: 'cdi', nome: 'CDI', niveis: [1, 1.06, 1.13] }, { ...o, id: 'ouro', nome: 'Ouro', niveis: [1, 1.5, 2] }] } })
  })
  await page.goto('/')
})

test('compara renda fixa: trocar o imposto da LCI muda quem ganha', async ({ page }) => {
  await page.getByRole('link', { name: 'Ferramentas' }).click()
  await page.getByRole('main').getByRole('link', { name: 'Renda fixa' }).click()
  const lci = page.getByRole('group', { name: 'LCI ou LCA' })
  await lci.getByRole('textbox', { name: /^Taxa/ }).fill('96')
  const primeiro = page.getByRole('list', { name: 'Resultado da comparação' }).getByRole('listitem').first()
  await expect(primeiro).toContainText('LCI ou LCA')
  await lci.getByLabel('Imposto de renda').selectOption('cinco')
  await expect(primeiro).toContainText('CDB')
  await expect(page.getByText('Imposto de 5%')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Por que CDB rende mais' })).toBeVisible()
  await page.getByRole('button', { name: 'Diferença' }).click()
  await expect(page.getByText('LCI ou LCA −R$')).toBeVisible()
  await expect(page.getByRole('table', { name: 'Cenários' }).getByRole('row')).toHaveCount(4)
  // O que foi digitado continua depois de recarregar.
  await page.reload()
  await expect(lci.getByRole('textbox', { name: /^Taxa/ })).toHaveValue('96')
  await expect(page.getByText('Imposto de 5%')).toBeVisible()
})

test('longo prazo, índices e notícias funcionam com a carteira vazia', async ({ page }) => {
  await page.goto('/#/ferramentas/longo-prazo')
  await page.getByLabel('Aporte por mês').fill('0')
  await page.getByLabel('Prazo').fill('2')
  await expect(page.getByRole('region', { name: 'Resultado' })).toContainText('R$ 1.210,00')
  await page.getByRole('link', { name: 'Índices' }).click()
  await expect(page.getByText('Bitcoin +90,0%')).toBeVisible()
  await page.getByRole('button', { name: 'Comparar Bitcoin no gráfico' }).click()
  await expect(page.getByText('Bitcoin +90,0%')).toBeHidden()
  await page.getByRole('link', { name: 'Notícias' }).click()
  await page.getByRole('button', { name: 'Bitcoin' }).click()
  await expect(page.getByRole('link', { name: 'Bitcoin de exemplo' })).toHaveAttribute('href', 'https://livecoins.com.br/exemplo/')
})

test('no celular, as telas novas não passam da largura', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 })
  for (const rota of ['noticias', 'ferramentas/longo-prazo', 'ferramentas/renda-fixa', 'ferramentas/indices', 'comparativo']) {
    await page.goto(`/#/${rota}`)
    await expect(page.getByRole('main')).not.toBeEmpty()
    await expect(page.getByRole('status')).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth), rota).toBeLessThanOrEqual(375)
  }
})
