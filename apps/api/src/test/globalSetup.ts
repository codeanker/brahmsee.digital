import type { TestProject } from 'vitest/node'

import { createTestDatabase, removeTestDatabase } from '../util/testDatabase.js'

export default function setup(project: TestProject) {
  const databaseUrl = project.config.env.DATABASE_URL
  createTestDatabase(databaseUrl)
  return () => removeTestDatabase(databaseUrl)
}
