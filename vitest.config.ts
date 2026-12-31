import { fileURLToPath } from 'node:url'
import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      reporter: ['text'],
    },
    projects: [
      {
        // Wie in der Vite-Konfiguration des Frontends
        resolve: { alias: { '@': fileURLToPath(new URL('./apps/frontend/src', import.meta.url)) } },
        test: {
          name: 'unit',
          include: ['**/*.test.ts'],
          // Tests mit Datenbank laufen im Projekt „api“, siehe apps/api/vitest.config.ts
          exclude: [...configDefaults.exclude, '**/*.db.test.ts'],
        },
      },
      'apps/api/vitest.config.ts',
    ],
  },
})
