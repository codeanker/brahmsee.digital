import { defineConfig } from 'vitest/config'

import { testDatabaseUrl } from './src/util/testDatabase.js'

// Je Lauf entsteht eine neue Datenbank auf dem Server aus DATABASE_URL
const databaseUrl = testDatabaseUrl(
  process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@postgres:5432/postgres?schema=public',
  'test'
)

export default defineConfig({
  test: {
    name: 'api',
    include: ['src/**/*.db.test.ts'],
    globalSetup: './src/test/globalSetup.ts',
    setupFiles: './src/test/setup.ts',
    env: {
      DATABASE_URL: databaseUrl,
      LOGGING_LEVEL: 'emerg',
      MAIL_SENDMAILS: 'false',
      MAIL_SENDGRID_APIKEY: '',
      TOMTOM_APIKEY: '',
    },
  },
})
