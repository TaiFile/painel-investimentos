import { expect, importarExtrato, test } from '../apoio/painel.ts'

const indice = { detalhe: '', unidade: 'reais', medida: 'em reais', grupo: 'mercado', atual: 10, data: '2026-01-06', antigo: false, desde: null, variacaoPct: 5, ultimaPct: 1, taxas: null, valores: [0, 5] }
const noticia = { publicadaEm: new Date().toISOString(), fonte: 'InfoMoney', tema: 'brasil', ativos: [] as string[] }

test.beforeEach(async ({ page }) => {
  await page.route('**/api/taxas', r => r.fulfill({ json: { selic: 13.75, cdi: 13.65, ipca12m: 4.5 } }))
  await page.route('**/api/focus', r => r.fulfill({ json: { data: '2026-01-02', antigo: false, selic: [{ ano: 2090, valor: 13.75 }], ipca: [{ ano: 2090, valor: 4 }] } }))
})

test('longo prazo: explica o valor errado, mostra ano a ano e volta ao exemplo', async ({ page }) => {
  await page.goto('/#/ferramentas/longo-prazo')
  await page.getByLabel('Prazo').fill('0')
  await expect(page.getByRole('alert')).toContainText('O prazo vai de 1 a 60 anos')
  await page.getByLabel('Prazo').fill('3')
  await page.getByText('Ver ano a ano').click()
  await expect(page.getByRole('region', { name: 'Resultado' }).getByRole('row')).toHaveCount(4)
  await page.getByRole('button', { name: 'Voltar ao exemplo' }).click()
  await expect(page.getByLabel('Prazo')).toHaveValue('20')
})

test('renda fixa: adiciona, tira e troca a base das taxas', async ({ page }) => {
  await page.goto('/#/ferramentas/renda-fixa')
  const resultado = page.getByRole('list', { name: 'Resultado da comparação' }).getByRole('listitem')
  await expect(resultado).toHaveCount(3)
  await page.getByRole('button', { name: 'Adicionar' }).click()
  await expect(resultado).toHaveCount(4)
  await page.getByRole('button', { name: 'Tirar Investimento 4' }).click()
  await expect(resultado).toHaveCount(3)
  await page.getByRole('button', { name: 'Taxas de hoje' }).click()
  await expect(page.getByLabel('CDI esperado')).toHaveValue('13,65')
  await page.getByLabel('Valor aplicado').fill('0')
  await expect(page.getByRole('alert')).toContainText('Informe quanto você quer aplicar.')
})

test('índices: recupera de uma falha, muda o período e avisa o que não veio', async ({ page }) => {
  const periodos: (string | null)[] = []
  let noAr = false
  await page.route('**/api/indices*', r => {
    const periodo = new URL(r.request().url()).searchParams.get('periodo')
    periodos.push(periodo)
    return noAr ? r.fulfill({ json: { periodo, datas: ['2025-01-06', '2026-01-06'], falhas: ['Dólar'], indices: [{ ...indice, id: 'bitcoin', nome: 'Bitcoin' }] } })
      : r.fulfill({ status: 500, json: { erro: 'Algo deu errado.' } })
  })
  await page.goto('/#/ferramentas/indices')
  await expect(page.getByRole('alert')).toContainText('Algo deu errado.')
  noAr = true
  await page.getByRole('button', { name: 'Tentar de novo' }).click()
  await expect(page.getByText('Não consegui buscar: Dólar.')).toBeVisible()
  await page.getByRole('button', { name: '5 anos' }).click()
  await expect(page.getByRole('heading', { name: 'Quanto cada um rendeu em 5 anos' })).toBeVisible()
  expect(periodos.at(-1)).toBe('5a')
  await page.reload()
  await expect(page.getByRole('button', { name: '5 anos' })).toHaveAttribute('aria-pressed', 'true')
})

test('notícias: começa pelas dos meus ativos, resume o dia e atualiza', async ({ page }) => {
  let titulo = 'Empresa Exemplo anuncia resultado'
  await page.route('**/api/noticias', r => r.fulfill({ json: { falhas: ['Livecoins'], noticias: [
    { ...noticia, titulo, url: 'https://www.infomoney.com.br/a', ativos: ['EXMP3'] }, { ...noticia, titulo: 'Bolsa fecha o dia', url: 'https://www.infomoney.com.br/b' }] } }))
  await page.route('**/api/meu-dia', r => r.fulfill({ json: { data: '2026-01-06', variacao: 15, variacaoPct: 1.4, ibovespaPct: 0.5, semPreco: [],
    ativos: [{ ticker: 'EXMP3', variacao: 15, variacaoPct: 2.9 }], pontos: [{ ticker: 'FICT11', tipo: 'concentracao', pct: 52 }] } }))
  await page.goto('/')
  await importarExtrato(page)
  await page.getByRole('link', { name: 'Notícias' }).click()
  await expect(page.getByRole('link', { name: titulo })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Bolsa fecha o dia' })).toHaveCount(0)
  await expect(page.getByText('Sem resposta agora de: Livecoins.')).toBeVisible()
  await expect(page.getByText(/Quem mais ajudou foi EXMP3/)).toBeVisible()
  await expect(page.getByText('É 52% da sua carteira.')).toBeVisible()
  await page.getByRole('button', { name: 'Investimentos no Brasil' }).click()
  await expect(page.getByRole('link', { name: 'Bolsa fecha o dia' })).toBeVisible()
  titulo = 'Empresa Exemplo revisa resultado'
  await page.getByRole('button', { name: 'Atualizar' }).click()
  await expect(page.getByRole('link', { name: titulo })).toBeVisible()
})
