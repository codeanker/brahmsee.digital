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
    await expect(page.getByRole('heading', { name: testNamen.gliederung })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Ausschreibungen' }).getByText(testNamen.veranstaltung)).toBeVisible()
    await expect(page.getByRole('region', { name: 'Verantwortliche' }).getByText(testAccounts.gliederung.email)).toBeVisible()
  })

  test('Gliederung anlegen', async ({ page }) => {
    await page.goto('/verwaltung/gliederungen/liste')
    await page.getByRole('link', { name: 'Gliederung anlegen' }).click()
    const blende = page.getByRole('dialog', { name: 'Gliederung anlegen' })
    await blende.getByLabel('Name').fill('Ortsgruppe Neustadt am Testsee')
    await blende.getByLabel('EDV-Nummer').fill('9900003')
    await blende.getByRole('button', { name: 'Speichern' }).click()

    await expect(page.getByRole('heading', { name: 'Ortsgruppe Neustadt am Testsee' })).toBeVisible()
    await expect(page.getByText('Niemand verantwortlich, 0 Ausschreibungen')).toBeVisible()
  })

  test('Ort in der Liste öffnen, ein verwendeter lässt sich nicht löschen', async ({ page }) => {
    await page.goto('/verwaltung/orte/liste')
    await page.getByRole('cell', { name: testNamen.ort }).click()
    const blende = page.getByRole('dialog', { name: 'Ort bearbeiten' })
    await expect(blende.getByLabel('Name')).toHaveValue(testNamen.ort)
    await expect(blende.getByLabel('Straße')).toHaveValue('Seeweg')
    await expect(blende.getByRole('button', { name: 'Löschen' })).toBeDisabled()
    await page.keyboard.press('Escape')
    await expect(blende).toBeHidden()
    await expect(page).toHaveURL(/orte\/liste/)
  })

  test('Ort anlegen, ändern und löschen', async ({ page }) => {
    await page.goto('/verwaltung/orte/liste')
    await page.getByRole('link', { name: 'Ort anlegen' }).click()
    const anlegen = page.getByRole('dialog', { name: 'Ort anlegen' })
    await anlegen.getByLabel('Name').fill('Bootshaus Testsee')
    await anlegen.getByLabel('Straße').fill('Am Steg')
    await anlegen.getByLabel('Hausnummer').fill('3')
    await anlegen.getByLabel('Postleitzahl').fill('24999')
    await anlegen.getByLabel('Ort', { exact: false }).last().fill('Testdorf')
    await anlegen.getByRole('button', { name: 'Speichern' }).click()
    await expect(anlegen).toBeHidden()

    await page.getByRole('cell', { name: 'Am Steg 3, 24999 Testdorf' }).click()
    const bearbeiten = page.getByRole('dialog', { name: 'Ort bearbeiten' })
    await bearbeiten.getByLabel('Hausnummer').fill('4')
    await bearbeiten.getByRole('button', { name: 'Speichern' }).click()
    await page.getByRole('cell', { name: 'Am Steg 4, 24999 Testdorf' }).click()
    await bearbeiten.getByRole('button', { name: 'Löschen' }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Löschen' }).click()
    await expect(page.getByText('Ort gelöscht')).toBeVisible()
    await expect(page.getByRole('cell', { name: 'Bootshaus Testsee' })).toHaveCount(0)
  })

  test('Person suchen, öffnen, bearbeiten und anmelden', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Suche' }).click()
    await page.getByRole('combobox', { name: 'Suchen' }).fill('Milo Testkind')
    await page.getByRole('option', { name: /^Milo Testkind/ }).first().waitFor()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { name: 'Milo Testkind' })).toBeVisible()

    await page.getByRole('button', { name: 'Verpflegung bearbeiten' }).click()
    await page.getByRole('dialog').getByText('Laktose').click()
    await page.getByRole('dialog').getByRole('button', { name: 'Speichern' }).click()
    await expect(page.getByRole('region', { name: 'Verpflegung' }).getByText('Laktose')).toBeVisible()

    await page.getByRole('button', { name: 'Anmelden', exact: true }).click()
    const blende = page.getByRole('dialog', { name: 'Person anmelden' })
    await blende.getByRole('button', { name: 'Bitte wählen' }).click()
    await blende.getByRole('option', { name: testNamen.veranstaltung }).click()
    await blende.getByRole('button', { name: 'Anmelden' }).click()
    await expect(page.getByRole('region', { name: 'Anmeldungen' }).getByRole('row', { name: /Offen/ })).toBeVisible()
  })

  test('Account öffnen und eine Änderung verwerfen', async ({ page }) => {
    await page.goto('/verwaltung/accounts/list')
    await page.getByRole('cell', { name: testAccounts.fremdeGliederung.email }).click()
    const email = page.getByLabel('E-Mail-Adresse')
    await email.fill('verworfen@e2e.example.org')
    await page.getByRole('button', { name: 'Verwerfen' }).click()
    await expect(email).toHaveValue(testAccounts.fremdeGliederung.email)
    await expect(page.getByText('Änderungen noch nicht gespeichert')).toBeHidden()
    await expect(page.getByRole('region', { name: 'Rollen' }).getByText(testNamen.fremdeGliederung)).toBeVisible()
  })

  test('Alte Adressen der Veranstaltungsliste führen zur Startseite', async ({ page }) => {
    await page.goto('/verwaltung/veranstaltung/liste')
    await expect(page).toHaveURL(/\/dashboard$/)
    await expect(page.getByRole('link', { name: testNamen.veranstaltung })).toBeVisible()
  })

  test('Eine unbekannte Adresse zeigt einen Hinweis statt einer leeren Seite', async ({ page }) => {
    for (const adresse of ['/gibt/es/nicht', '/verwaltung/accounts/00000000-0000-4000-8000-000000000000/detail']) {
      await page.goto(adresse)
      await expect(page.getByRole('heading', { name: 'Diese Seite gibt es hier nicht' })).toBeVisible()
    }
    await page.getByRole('link', { name: 'Zur Startseite' }).click()
    await expect(page.getByRole('link', { name: testNamen.veranstaltung })).toBeVisible()
  })
})

for (const rolle of ['gliederung', 'teilnehmer'] as const) {
  test.describe(`Verwaltung als ${rolle}`, () => {
    test.use({ storageState: sessionFor(rolle) })

    test('Accounts zeigt die Seite nicht an, und auch der Server verweigert sie', async ({ page }) => {
      await page.goto('/verwaltung/accounts/list')
      await expect(page.getByRole('heading', { name: 'Diese Seite gibt es hier nicht' })).toBeVisible()

      // Ohne die Seite dazwischen, so wie es jemand mit dem eigenen Zugang versuchen könnte
      const jwt = await page.evaluate(() => sessionStorage.getItem('jwt') ?? localStorage.getItem('jwt'))
      expect(jwt).not.toBeNull()
      const input = encodeURIComponent(JSON.stringify({ json: { pagination: { pageIndex: 0, pageSize: 10 } } }))
      const response = await page.request.get(`/api/trpc/account.verwaltungList?input=${input}`, {
        headers: { authorization: `Bearer ${jwt}` },
      })
      expect(response.status()).toBe(403)
    })
  })
}
