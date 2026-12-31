import { describe, expect, it } from 'vitest'

import { neuesGeheimnis, passenderSchritt, schrittUm, totpCode } from './totp.js'

// Schlüssel und Zeiten aus RFC 6238, Anhang B. Dort stehen acht Stellen, wir nutzen die letzten sechs.
const geheimnis = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'

describe('Code aus der App', () => {
  it.each([
    [59, '287082'],
    [1111111109, '081804'],
    [1111111111, '050471'],
    [1234567890, '005924'],
    [2000000000, '279037'],
    [20000000000, '353130'],
  ])('stimmt nach %i Sekunden mit dem Standard überein', (sekunden, code) => {
    expect(totpCode(geheimnis, schrittUm(sekunden * 1000))).toBe(code)
  })

  it('gilt einen Zeitschritt davor und danach', () => {
    const eigenes = neuesGeheimnis()
    expect(eigenes).toMatch(/^[A-Z2-7]{32}$/)
    const jetzt = schrittUm()
    expect(passenderSchritt(eigenes, totpCode(eigenes, jetzt - 1))).toBeLessThanOrEqual(jetzt)
    expect(passenderSchritt(eigenes, totpCode(eigenes, jetzt - 4))).toBeUndefined()
  })
})
