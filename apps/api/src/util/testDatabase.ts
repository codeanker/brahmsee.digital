import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { PrismaClient } from '@prisma/client'

const apiRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

const testDatabaseName = /^brahmsee_(e2e|test)_[a-z0-9]+$/

/**
 * Adresse einer neuen Testdatenbank. Der Server kommt aus `baseUrl`, der Name ist je Lauf ein anderer.
 * So trifft ein Testlauf nie eine vorhandene Datenbank.
 */
export function testDatabaseUrl(baseUrl: string, art: 'e2e' | 'test', lauf = Date.now().toString(36)): string {
  const url = new URL(baseUrl)
  url.pathname = `/brahmsee_${art}_${lauf}`
  return url.toString()
}

export function isTestDatabase(databaseUrl: string | undefined): databaseUrl is string {
  return databaseUrl !== undefined && testDatabaseName.test(new URL(databaseUrl).pathname.slice(1))
}

/**
 * Legt die Testdatenbank an und spielt alle Migrationen ein. Vorhandene Daten werden nicht gelöscht.
 */
export function createTestDatabase(databaseUrl: string | undefined) {
  if (!isTestDatabase(databaseUrl)) {
    throw new Error('DATABASE_URL zeigt nicht auf eine Testdatenbank (brahmsee_e2e_… oder brahmsee_test_…).')
  }

  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    cwd: apiRoot,
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: ['ignore', 'ignore', 'inherit'],
  })
}

/**
 * Entfernt die Datenbank eines Testlaufs. Andere Namen als die aus `testDatabaseUrl` werden abgelehnt.
 */
export async function removeTestDatabase(databaseUrl: string | undefined) {
  if (!isTestDatabase(databaseUrl)) {
    throw new Error('Nur Testdatenbanken (brahmsee_e2e_… oder brahmsee_test_…) dürfen entfernt werden.')
  }

  const name = new URL(databaseUrl).pathname.slice(1)
  const server = new URL(databaseUrl)
  server.pathname = '/postgres'

  const client = new PrismaClient({ datasources: { db: { url: server.toString() } } })
  await client.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`)
  await client.$disconnect()
}
