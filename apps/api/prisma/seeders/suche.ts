import { logger } from '../../src/logger.js'
import { syncAllPersonsToMeili } from '../../src/meilisearch/person.js'

import type { Seeder } from './index.js'

/** Die Suche findet Personen nur, wenn sie im Index stehen */
const createSuchindex: Seeder = async function () {
  try {
    await syncAllPersonsToMeili()
  } catch (error) {
    logger.warn('Meilisearch ist nicht erreichbar, die Suche zeigt keine Personen.', { error: String(error) })
  }
}

export default createSuchindex
