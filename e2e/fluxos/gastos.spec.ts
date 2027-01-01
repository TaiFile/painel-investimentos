import { gravarGastos } from '../apoio/extrato-do-banco.ts'
import { cartao, expect, test } from '../apoio/painel.ts'

test('sem as chaves da Pluggy, os gastos explicam como conectar', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Gastos' }).click()
  await expect(page.getByRole('heading', { name: 'Conecte seu banco' })).toBeVisible()
})

test.describe('com o extrato do mês passado', () => {
  test.beforeEach(async ({ page, sql }) => {
    await gravarGastos(sql)
    await page.goto('/#/gastos')
    await page.getByRole('button', { name: 'Ver o mês anterior' }).click()
    await expect(page.locator('.resumo-ganhos')).toContainText('EntrouR$ 3.000,00')
  })

  test('mostra o resumo, a fatura e as contas que se repetem', async ({ page }) => {
    await expect(page.locator('.resumo-ganhos')).toHaveText('EntrouR$ 3.000,00GastouR$ 390,00SobrouR$ 2.610,0087% do que entrouGuardouR$ 300,00')
    await expect(cartao(page, 'Cartão Banco Exemplo')).toContainText('R$ 500,00 usados do limite de R$ 2.000,00')
    await expect(cartao(page, 'Contas que se repetem')).toContainText('Assinatura FilmesAssinaturas e apps, por volta do dia 28R$ 40,00')
    await page.getByRole('button', { name: 'Ver o mês anterior' }).click()
    await expect(page.locator('.resumo-ganhos')).toContainText('GastouR$ 40,00')
    await page.getByRole('button', { name: 'Ver o próximo mês' }).click()
    await expect(page.locator('.resumo-ganhos')).toContainText('GastouR$ 390,00')
  })

  test('filtra os lançamentos por categoria, tipo e busca', async ({ page }) => {
    const itens = page.locator('.lancamentos li')
    await expect(itens).toHaveCount(6)
    await page.getByRole('button', { name: 'Lazer', exact: true }).click()
    await expect(itens).toHaveCount(1)
    await expect(itens).toContainText('Cinema Central')
    await page.getByRole('button', { name: 'Tirar filtro: Lazer' }).click()
    await page.getByRole('button', { name: 'Guardado' }).click()
    await expect(itens).toHaveCount(1)
    await expect(itens).toContainText('Cofrinho Viagem')
    await page.getByRole('button', { name: 'Tudo', exact: true }).click()
    await page.getByLabel('Buscar lançamento').fill('mercadinho')
    await expect(itens).toHaveCount(2)
    await page.getByLabel('Buscar lançamento').fill('nada parecido')
    await expect(page.getByText('Nada encontrado.')).toBeVisible()
  })

  test('põe um limite, avisa que passou e tira', async ({ page }) => {
    const limite = page.getByRole('button', { name: 'Limite de Mercado' })
    const salvar = async (valor: string) => {
      await limite.click()
      await page.getByLabel('Limite por mês').fill(valor)
      await page.getByRole('dialog').getByRole('button', { name: 'Salvar limite' }).click()
      await expect(page.getByRole('dialog')).toHaveCount(0)
    }
    await salvar('250,00')
    await expect(limite).toHaveText('Passou R$ 50,00 do limite')
    await salvar('')
    await expect(limite).toHaveText('Pôr limite')
  })

  test('trocar a categoria muda todas as compras do lugar e continua após recarregar', async ({ page }) => {
    const categorias = page.getByLabel('Categoria de Mercadinho Azul')
    await categorias.first().selectOption('Compras')
    await expect(categorias.first()).toHaveValue('Compras')
    await expect(categorias.last()).toHaveValue('Compras')
    await page.reload()
    await page.getByRole('button', { name: 'Ver o mês anterior' }).click()
    await expect(categorias).toHaveCount(2)
    await expect(categorias.last()).toHaveValue('Compras')
  })
})
