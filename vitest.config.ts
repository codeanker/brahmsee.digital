import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    name: 'unit',
    coverage: {
      provider: 'v8',
      reporter: ['text'],
    },
    include: ['**/*.test.ts'],
    // Tests mit Datenbank laufen im Projekt „api“, siehe apps/api/vitest.config.ts
    exclude: [...configDefaults.exclude, '**/*.db.test.ts'],
  },
})
