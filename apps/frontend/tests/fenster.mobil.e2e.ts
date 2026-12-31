import { expect, test } from '@playwright/test'

import { sessionFor } from './helpers/session'

test.use({ storageState: sessionFor('admin') })

for (const { art, seite, oeffnen, name } of [
  { art: 'Modal', seite: '/verwaltung/orte/liste', oeffnen: 'Ort anlegen', name: 'Ort anlegen' },
  { art: 'Drawer', seite: '/verwaltung/zelte/bestand', oeffnen: 'Zelt hinzufügen', name: 'Zelt hinzufügen' },
]) {
  test(`${art} liegt auf dem Smartphone unten am Rand`, async ({ page }) => {
    await page.goto(seite)
    await page.getByRole('link', { name: oeffnen }).click()
    const dialog = page.getByRole('dialog', { name })
    const { width, height } = page.viewportSize()!
    const kante = (await dialog.boundingBox())!
    expect({ x: kante.x, breite: kante.width, unten: kante.y + kante.height }).toEqual({ x: 0, breite: width, unten: height })
    await expect(dialog).toHaveCSS('border-radius', '24px 24px 0px 0px')
    expect((await dialog.getByRole('button', { name: 'Speichern' }).boundingBox())?.height).toBeGreaterThanOrEqual(48)
    expect((await dialog.getByRole('textbox').first().boundingBox())?.height).toBeGreaterThanOrEqual(48)
  })
}
