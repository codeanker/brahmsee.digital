import { expect, test } from '@playwright/test'

import { sessionFor } from './helpers/session'

test.use({ storageState: sessionFor('admin') })

const stufen = [
  { fenster: 1440, menue: 256, blende: 520, schrift: '14px' },
  { fenster: 1536, menue: 288, blende: 600, schrift: '15px' },
  { fenster: 1920, menue: 320, blende: 720, schrift: '16px' },
]

for (const { fenster, menue, blende, schrift } of stufen) {
  test(`Menü und Blende bei ${fenster} px`, async ({ page }) => {
    // Niedriges Fenster, damit der Inhalt der Blende scrollt
    await page.setViewportSize({ width: fenster, height: 420 })
    await page.goto('/verwaltung/orte/liste')

    const punkt = page.getByRole('navigation', { name: 'Hauptmenü' }).getByRole('link', { name: 'Gliederungen' })
    await expect(punkt).toHaveCSS('font-size', schrift)
    // Der Rahmen des Menüs hat auf beiden Seiten 20 px Abstand
    expect((await punkt.boundingBox())?.width).toBe(menue - 40)

    await page.getByRole('link', { name: 'Ort anlegen' }).click()
    const dialog = page.getByRole('dialog')
    expect((await dialog.boundingBox())?.width).toBe(blende)

    await dialog.getByLabel('Land').scrollIntoViewIfNeeded()
    await expect(dialog.getByRole('heading')).toBeInViewport({ ratio: 1 })
    await expect(dialog.getByRole('button', { name: 'Speichern' })).toBeInViewport({ ratio: 1 })
  })
}
