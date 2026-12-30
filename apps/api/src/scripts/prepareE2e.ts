import { createTestDatabase } from '../util/testDatabase.js'

// Erst anlegen, dann laden: test.ts öffnet beim Import die Verbindung zur Datenbank
createTestDatabase(process.env.DATABASE_URL)

const { prisma, seedTestData } = await import('../util/test.js')
await seedTestData()
await prisma.$disconnect()
