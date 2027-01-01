import type { Page } from '@playwright/test'
import { gravarRendaFixa } from '../apoio/extrato-do-banco.ts'
import { expect, linha, test } from '../apoio/painel.ts'

test('sem as chaves da Pluggy, a renda fixa explica como conectar', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Renda fixa' }).click()
  await expect(page.getByRole('heading', { name: 'Conecte seus bancos' })).toBeVisible()
})

test.describe('com aplicações lidas do banco', () => {
  test.beforeEach(async ({ sql }) => { await gravarRendaFixa(sql) })
  const aplicacao = (page: Page, nome: string) => page.locator('.aplicacoes li').filter({ hasText: nome })

  test('soma tudo, mostra o rendimento e corrige o cofrinho', async ({ page }) => {
    await page.goto('/#/renda-fixa')
    const resumo = page.locator('.resumo-ganhos')
    await expect(resumo).toContainText('Você temR$ 2.500,50')
    await expect(resumo).toContainText('+R$ 0,75')
    await expect(aplicacao(page, 'CDB Exemplo')).toContainText('Corretora Exemplo, 110% do CDI, vence em 01/03/2031')
    await page.getByRole('button', { name: 'Por mês' }).click()
    await expect(page.getByRole('button', { name: 'Por mês' })).toHaveAttribute('aria-pressed', 'true')

    const cofrinho = aplicacao(page, 'Cofrinho Viagem')
    await expect(cofrinho).toContainText('Valor calculado. Confira no app do banco.')
    await cofrinho.getByRole('button', { name: 'Corrigir Cofrinho Viagem' }).click()
    const d = page.getByRole('dialog')
    await d.getByLabel('Quanto tem hoje').fill('1.234,56')
    await d.getByLabel(/do CDI/).fill('999')
    await d.getByRole('button', { name: 'Corrigir Cofrinho Viagem' }).click()
    await expect(d.getByRole('alert')).toBeVisible()
    await expect(d.getByLabel('Quanto tem hoje')).toHaveValue('1.234,56')
    await d.getByLabel(/do CDI/).fill('120')
    await d.getByRole('button', { name: 'Corrigir Cofrinho Viagem' }).click()
    await expect(d).toHaveCount(0)
    await expect(cofrinho).toContainText('120% do CDI')
    await expect(cofrinho).toContainText('R$ 1.234,56')
    await expect(resumo).toContainText('Você temR$ 2.735,06')
  })

  test('aparece em Ativos, e desligar nas configurações tira das contas', async ({ page }) => {
    await page.goto('/#/ativos')
    await expect(linha(page, 'CDB Exemplo')).toContainText('R$ 1.000,50')
    await page.getByRole('link', { name: 'Configurações', exact: true }).click()
    const chave = page.getByRole('switch', { name: /^CDB Exemplo/ })
    await chave.click()
    await expect(chave).not.toBeChecked()
    await page.getByRole('link', { name: 'Renda fixa', exact: true }).click()
    await expect(page.locator('.resumo-ganhos')).toContainText('Você temR$ 1.500,00')
    await expect(aplicacao(page, 'CDB Exemplo')).toHaveCount(0)
  })
})
