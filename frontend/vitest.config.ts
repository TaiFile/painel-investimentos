import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const comum = { environment: 'jsdom', setupFiles: ['tests/apoio/preparar.ts'] }
export default defineConfig({
  plugins: [react()],
  test: {
    coverage: { include: ['src/**'], exclude: ['src/main.tsx'], reporter: ['text', 'html'] },
    projects: [
      { extends: true, test: { ...comum, name: 'unit', include: ['tests/unit/**/*.test.{ts,tsx}'] } },
      // A tela inteira de verdade, com a API simulada na rede.
      { extends: true, test: { ...comum, name: 'integration', include: ['tests/integration/**/*.test.tsx'] } },
    ],
  },
})
