import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    coverage: { include: ['src/**'], exclude: ['src/main.ts', 'src/mcp.ts'], reporter: ['text', 'html'] },
    projects: [
      { test: { name: 'unit', include: ['tests/unit/**/*.test.ts'] } },
      // Precisa de DATABASE_URL. Cada teste cria e apaga o próprio schema.
      { test: { name: 'integration', include: ['tests/integration/**/*.test.ts'], testTimeout: 20_000 } },
    ],
  },
})
