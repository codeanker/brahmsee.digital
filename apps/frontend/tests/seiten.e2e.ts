import { expect, test } from '@playwright/test'

import { adressenFuer, alleRouten, pruefeAdressen, type Rolle } from './helpers/seiten'

// Jede Rolle steht für sich und liest nur
test.describe.configure({ mode: 'parallel' })

test('Kein Routenname kommt doppelt vor', async ({ page }) => {
  const { namen } = await alleRouten(page)
  expect(namen.length).toBeGreaterThan(20)
  // Vue Router verwirft von zwei gleichnamigen Routen die erste ohne Meldung
  expect(namen.filter((name, index) => namen.indexOf(name) !== index)).toEqual([])
})

const rollen: Rolle[] = ['admin', 'gliederung', 'anmeldebuero', 'teilnehmer', 'crew', 'ohne Login']
for (const rolle of rollen) {
  test(`Jede Adresse lässt sich öffnen: ${rolle}`, async ({ page, browser }) => {
    test.setTimeout(150_000)
    expect(await pruefeAdressen(browser, rolle, await adressenFuer(page, rolle))).toEqual([])
  })
}
