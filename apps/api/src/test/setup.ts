import { vi } from 'vitest'

import config from '../config.js'
import { isTestDatabase } from '../util/testDatabase.js'

if (!isTestDatabase(config.db.url)) {
  throw new Error('Die Tests dürfen nur gegen eine Testdatenbank laufen.')
}

// Tests verschicken keine E-Mails und schreiben nicht in den Suchindex der Entwicklung
vi.mock('../util/mail.js', async (original) => ({ ...(await original<object>()), sendMail: vi.fn(), versende: vi.fn() }))
vi.mock('../meilisearch/person.js', () => ({ updateMeiliPerson: vi.fn(), deleteMeiliPerson: vi.fn() }))
