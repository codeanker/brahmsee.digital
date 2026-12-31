import { expect, test } from '@playwright/test'

import { adressenFuer, pruefeAdressen, ueberstand, type Rolle } from './helpers/seiten'

// Jede Rolle steht für sich und liest nur
test.describe.configure({ mode: 'parallel' })

// Schmaler als das Gerät der übrigen Tests, damit auch kleine Smartphones passen
const viewport = { width: 375, height: 812 }

const rollen: Rolle[] = ['admin', 'gliederung', 'anmeldebuero', 'teilnehmer', 'crew', 'ohne Login']
for (const rolle of rollen) {
  test(`Auf dem Smartphone ragt nichts über den rechten Rand: ${rolle}`, async ({ page, browser }) => {
    test.setTimeout(150_000)
    expect(await pruefeAdressen(browser, rolle, await adressenFuer(page, rolle), ueberstand, viewport)).toEqual([])
  })
}
