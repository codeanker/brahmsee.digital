import { expect, test } from '@playwright/test'

import { kindAusfuellen, notfallkontaktAusfuellen, verbindlichAnmelden } from './helpers/anmeldung'
import { eigeneAusschreibung } from './helpers/familie'

test('Anmeldung auf dem Smartphone, kein Schritt scrollt seitlich', async ({ page }) => {
  const passt = async () =>
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  const { id } = await eigeneAusschreibung('smartphone')
  await page.goto(`/ausschreibung/${id}/anmeldung`)
  await expect(page.getByText('Schritt 1 von 4')).toBeVisible()
  await kindAusfuellen(page, { vorname: 'Mats', email: 'mats@e2e.example.org' })
  await passt()
  await page.getByRole('radio', { name: 'Omnivor' }).check()
  await page.getByRole('button', { name: 'Weiter zu Notfallkontakten' }).click()
  await notfallkontaktAusfuellen(page)
  await passt()
  await page.getByRole('button', { name: 'Weiter zum Prüfen' }).click()
  await expect(page.getByText('Schritt 4 von 4')).toBeVisible()
  await passt()
  await verbindlichAnmelden(page)
  await expect(page.getByRole('heading', { name: 'Mats ist angemeldet' })).toBeVisible()
  await passt()
})
