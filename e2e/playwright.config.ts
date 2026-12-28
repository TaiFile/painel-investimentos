import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'fluxos',
  // Os fluxos usam o mesmo banco, que é limpo antes de cada um.
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'resultado/relatorio' }]],
  outputDir: 'resultado/falhas',
  use: {
    baseURL: process.env.URL_PAINEL ?? 'http://localhost',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    viewport: { width: 1280, height: 900 },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    launchOptions: { executablePath: process.env.NAVEGADOR || undefined },
  },
})
