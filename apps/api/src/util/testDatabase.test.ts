import { describe, expect, it } from 'vitest'

import { createTestDatabase, isTestDatabase, removeTestDatabase, testDatabaseUrl } from './testDatabase.js'

const server = 'postgresql://postgres:postgres@postgres:5432'

describe('Testdatenbank', () => {
  it('bekommt je Lauf einen eigenen Namen auf demselben Server', () => {
    expect(testDatabaseUrl(`${server}/brahmsee.digital?schema=public`, 'e2e', 'abc1')).toBe(
      `${server}/brahmsee_e2e_abc1?schema=public`
    )
  })

  it('erkennt nur Namen, die zu einem Testlauf gehören', () => {
    expect(isTestDatabase(testDatabaseUrl(`${server}/x`, 'test'))).toBe(true)
    expect(isTestDatabase(`${server}/brahmsee.digital?schema=public`)).toBe(false)
    expect(isTestDatabase(`${server}/brahmsee_e2e`)).toBe(false)
    expect(isTestDatabase(undefined)).toBe(false)
  })

  it('verweigert andere Datenbanken, bevor etwas ausgeführt wird', () => {
    // Der Server existiert nicht, der Aufruf muss schon am Namen scheitern
    expect(() => createTestDatabase('postgresql://x:x@server.invalid:5432/brahmsee.digital')).toThrow(
      'zeigt nicht auf eine Testdatenbank'
    )
  })

  it('entfernt nur Testdatenbanken', async () => {
    await expect(removeTestDatabase('postgresql://x:x@server.invalid:5432/brahmsee.digital')).rejects.toThrow(
      'Nur Testdatenbanken'
    )
  })
})
