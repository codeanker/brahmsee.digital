import path from 'node:path'

import { defineConfig, devices } from '@playwright/test'

import { testDatabaseUrl } from '@codeanker/api/test-database'

import { iscClientId } from './tests/helpers/isc'

const apiPort = 3131
const build = 'test-results/dist'
const frontendUrl = 'https://localhost:8181'

// Je Lauf entsteht eine neue Datenbank. Der Name wird nur einmal gebildet, die Worker übernehmen ihn aus der Umgebung.
process.env.E2E_DATABASE_URL ??= testDatabaseUrl(
  process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@postgres:5432/postgres?schema=public',
  'e2e'
)
// Prisma öffnet sonst je Prozess doppelt so viele Verbindungen wie Prozessoren, Postgres erlaubt zusammen nur 100
const datenbank = new URL(process.env.E2E_DATABASE_URL)
datenbank.searchParams.set('connection_limit', '10')
process.env.E2E_DATABASE_URL = datenbank.toString()
process.env.DATABASE_URL = process.env.E2E_DATABASE_URL

/** Ein eigener Realm je Lauf, siehe tests/helpers/keycloak.ts */
process.env.E2E_KEYCLOAK_URL ??= 'http://keycloak:6060'
process.env.E2E_KEYCLOAK_REALM ??= `e2e-${Date.now()}`

const apiEnv = {
  NODE_ENV: 'test',
  DATABASE_URL: process.env.E2E_DATABASE_URL,
  SERVER_PORT: String(apiPort),
  CLIENT_URL: frontendUrl,
  AUTHENTICATION_DLRG_ISSUER: `${process.env.E2E_KEYCLOAK_URL}/realms/${process.env.E2E_KEYCLOAK_REALM}`,
  AUTHENTICATION_DLRG_CLIENTID: iscClientId,
  AUTHENTICATION_DLRG_CLIENTSECRET: '',
  AUTHENTICATION_DLRG_ALLOWINSECURE: 'true',
  MEILISEARCH_INDEX_PREFIX: 'e2e_',
  FILE_PROVIDER_LOCAL_PATH: path.resolve('test-results/uploads'),
  // Tests verschicken nie eine E-Mail und rufen keine bezahlten Dienste auf
  MAIL_SENDMAILS: 'false',
  MAIL_SENDGRID_APIKEY: '',
  TOMTOM_APIKEY: '',
}

export default defineConfig({
  globalSetup: './tests/helpers/keycloak.ts',
  globalTeardown: './tests/helpers/removeDatabase.ts',
  testDir: './tests',
  testMatch: '**/*.e2e.ts',
  outputDir: './test-results/artifacts',
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: process.env.CI ? 2 : 5,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: frontendUrl,
    ignoreHTTPSErrors: true,
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
    // Nur offline.mobil.e2e.ts prüft den Service Worker, sonst lädt jede Seite frisch
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'anmeldung', testMatch: '**/*.setup.ts' },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
      dependencies: ['anmeldung'],
      testIgnore: '**/*.mobil.e2e.ts',
    },
    {
      name: 'smartphone',
      use: { ...devices['Pixel 7'] },
      dependencies: ['anmeldung'],
      testMatch: '**/*.mobil.e2e.ts',
    },
  ],
  webServer: [
    {
      name: 'api',
      command: 'pnpm exec tsx src/scripts/prepareE2e.ts && pnpm exec tsx src/server.ts',
      cwd: '../api',
      port: apiPort,
      env: apiEnv,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      name: 'frontend',
      // Der fertige Build lädt je Seite wenige Dateien statt mehrerer Hundert, damit läuft alles in einem Bruchteil der Zeit
      command: process.env.E2E_DEV
        ? 'pnpm exec vite --port 8181 --strictPort'
        : `pnpm exec vite build --outDir ${build} --emptyOutDir --logLevel warn && pnpm exec vite preview --outDir ${build} --port 8181 --strictPort`,
      port: 8181,
      env: { E2E: '1', API_PROXY_TARGET: `http://127.0.0.1:${apiPort}` },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
})
