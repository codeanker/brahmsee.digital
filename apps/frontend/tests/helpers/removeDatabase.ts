import { removeTestDatabase } from '@codeanker/api/test-database'

/** Entfernt nach dem Lauf die Datenbank, die er selbst angelegt hat. */
export default async function () {
  await removeTestDatabase(process.env.E2E_DATABASE_URL)
}
