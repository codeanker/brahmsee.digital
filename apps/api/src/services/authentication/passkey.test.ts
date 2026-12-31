import { describe, expect, it } from 'vitest'

import { erwarteteAdresse } from './passkey.js'

const vom = (origin: string) => Buffer.from(JSON.stringify({ origin })).toString('base64url')

describe('erwarteteAdresse', () => {
  it('nimmt auf localhost jeden Port', () => {
    expect(erwarteteAdresse(vom('https://localhost:8081'), 'https://localhost:8080')).toBe('https://localhost:8081')
  })

  it('bleibt auf localhost bei der eigenen Adresse, wenn die Anfrage von woanders kommt', () => {
    expect(erwarteteAdresse(vom('https://localhost.example.org'), 'https://localhost:8080')).toBe('https://localhost:8080')
    expect(erwarteteAdresse('kein JSON', 'https://localhost:8080')).toBe('https://localhost:8080')
  })

  it('verlangt sonst die eigene Adresse samt Port', () => {
    for (const fremd of ['https://localhost:8080', 'https://anmeldung.example.org:8443', 'https://example.org']) {
      expect(erwarteteAdresse(vom(fremd), 'https://anmeldung.example.org')).toBe('https://anmeldung.example.org')
    }
  })
})
