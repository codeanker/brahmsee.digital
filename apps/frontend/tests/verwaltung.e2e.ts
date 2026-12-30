import { expect, test } from '@playwright/test'

import { testAccounts, testNamen } from '@codeanker/api/test'

import { sessionFor } from './helpers/session'

test.describe('Verwaltung als Admin', () => {
  test.use({ storageState: sessionFor('admin') })

  test('Accounts auflisten', async ({ page }) => {
    await page.goto('/verwaltung/accounts/list')
    await expect(page.getByRole('row', { name: new RegExp(testAccounts.gliederung.email) })).toBeVisible()
  })

  test('Gliederungen auflisten und Details ansehen', async ({ page }) => {
    await page.goto('/verwaltung/gliederungen/liste')
    await page.getByRole('cell', { name: testNamen.gliederung }).click()
    await expect(page.getByLabel('Name')).toHaveValue(testNamen.gliederung)
  })

  test('Gliederung anlegen', async ({ page }) => {
    await page.goto('/verwaltung/gliederungen/liste')
    await page.getByRole('link', { name: 'Gliederung anlegen' }).click()
    // Auch die Suche der Liste passt auf „Name“, erst die neue Seite abwarten
    await expect(page).toHaveURL(/gliederungen\/erstellen/)
    await page.getByLabel('Name').fill('Ortsgruppe Neustadt am Testsee')
    await page.getByLabel('EDV').fill('9900003')
    await page.getByRole('button', { name: 'Speichern' }).click()

    await expect(page).toHaveURL(/gliederungen\/liste/)
    await expect(page.getByRole('cell', { name: 'Ortsgruppe Neustadt am Testsee' })).toBeVisible()
  })

  test('Orte auflisten und Details ansehen', async ({ page }) => {
    await page.goto('/verwaltung/orte/liste')
    await page.getByRole('cell', { name: testNamen.ort }).click()
    await expect(page.getByLabel('Name')).toHaveValue(testNamen.ort)
  })

  test('Alle Veranstaltungen auflisten', async ({ page }) => {
    await page.goto('/verwaltung/veranstaltung/liste')
    await expect(page.getByRole('cell', { name: testNamen.veranstaltung })).toBeVisible()
    await expect(page.getByRole('cell', { name: testNamen.vergangeneVeranstaltung })).toBeVisible()
  })
})

for (const rolle of ['gliederung', 'teilnehmer'] as const) {
  test.describe(`Verwaltung als ${rolle}`, () => {
    test.use({ storageState: sessionFor(rolle) })

    test('Accounts werden vom Server verweigert', async ({ page }) => {
      const antwort = page.waitForResponse((r) => r.url().includes('account.verwaltungList'))
      await page.goto('/verwaltung/accounts/list')
      // Mehrere Abfragen teilen sich eine Antwort, deshalb zählt der Eintrag dieser Prozedur
      const response = await antwort
      const index = new URL(response.url()).pathname.split('/').at(-1)!.split(',').indexOf('account.verwaltungList')
      expect((await response.json())[index].error.json.data.httpStatus).toBe(403)
      await expect(page.getByText(testAccounts.admin.email)).toHaveCount(0)
    })
  })
}
