import { expect, importarExtrato, linha, test } from '../apoio/painel.ts'

test('evolução da carteira com comparação, e os gráficos de um ativo', async ({ page }) => {
  // Os preços vêm da internet: aqui são simulados.
  await page.route('**/api/evolucao*', r => r.fulfill({ json: {
    datas: ['2026-01-05', '2026-01-20'], valor: [1000, 1100], colocado: [1000, 1000], semPreco: [],
    comparado: new URL(r.request().url()).searchParams.get('comparar') === 'cdi' ? [1000, 1006] : null } }))
  const g = { valor: 12, pct: 1.2 }
  const resumo = { dia: g, mes: g, ano: g, total: g }
  await page.route('**/api/ganhos*', r => r.fulfill({ json: { semPreco: [], ganhos: {
    dia: '2026-01-20', desde: '2026-01-05', colocado: 1000, vale: 1100, resumo, dias: [{ data: '2026-01-20', ganho: g }], meses: [{ mes: '2026-01', ganho: g }], porAtivo: [] } } }))
  await page.route('**/api/ativos/*/precos*', r => r.fulfill({ json: { precos: {
    datas: ['2025-12-01', '2026-01-20'], precos: [30, 36], maxima12m: 40, minima12m: 20, meses: [{ mes: '2025-12', pct: -2 }, { mes: '2026-01', pct: 10 }] } } }))

  await page.goto('/')
  await importarExtrato(page)
  await page.getByRole('link', { name: 'Ativos', exact: true }).click()
  await expect(page.getByText(/vale R\$\s1\.100,00, com R\$\s1\.000,00 colocados/)).toBeVisible()
  await page.getByRole('button', { name: 'CDI', exact: true }).click()
  await expect(page.getByText(/No CDI, seriam R\$\s1\.006,00/)).toBeVisible()

  await page.getByRole('button', { name: 'Por mês' }).click()
  await expect(page.getByText(/^Média de \+R\$\s12,00 por mês/)).toBeVisible()

  await linha(page, 'EXMP3').getByRole('link').first().click()
  await expect(page.getByRole('heading', { name: 'Preço de EXMP3' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Quanto você ganhou com EXMP3' })).toBeVisible()
  await expect(page.getByText('Suas compras')).toBeVisible()
  await expect(page.getByText('janeiro de 2026')).toBeVisible()
})

test('os cartões mostram cada ativo por completo', async ({ page }) => {
  await page.goto('/')
  await importarExtrato(page)
  await page.getByRole('link', { name: 'Ativos', exact: true }).click()
  await page.getByRole('button', { name: 'Cartões' }).click()
  const exmp3 = page.locator('.cartao-ativo').filter({ hasText: 'EXMP3' })
  await expect(exmp3).toContainText('Quantidade15')
  await expect(exmp3).toContainText(/Preço médioR\$\s35,00/)
  await page.reload()
  await expect(exmp3).toBeVisible()
})

test('o comparativo abre pelos ativos e lembra da simulação', async ({ page }) => {
  await page.route('**/api/comparativo*', r => r.fulfill({ json: { datas: ['2025-01-06', '2026-01-06'], semDados: [],
    investimentos: [{ id: 'EXMP3', nome: 'EXMP3', detalhe: '', ate: '2026-01-06', niveis: [1, 1.3] }], indices: [{ id: 'cdi', nome: 'CDI', detalhe: '', ate: '2026-01-06', niveis: [1, 1.13] }] } }))
  await page.goto('/')
  await importarExtrato(page)
  await page.getByRole('link', { name: 'Ativos', exact: true }).click()
  await page.getByRole('link', { name: 'Comparativo' }).click()
  await page.getByLabel('Se eu tivesse colocado').fill('2.000')
  await expect(page.getByRole('row', { name: /^EXMP3/ })).toContainText(/R\$\s2\.600,00\+30,00%\+R\$\s340,00/)
  await page.reload()
  await expect(page.getByLabel('Se eu tivesse colocado')).toHaveValue('2.000')
})
