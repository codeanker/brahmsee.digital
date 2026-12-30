import { fileURLToPath } from 'node:url'
import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  // Wie in der Vite-Konfiguration des Frontends
  resolve: { alias: { '@': fileURLToPath(new URL('./apps/frontend/src', import.meta.url)) } },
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
