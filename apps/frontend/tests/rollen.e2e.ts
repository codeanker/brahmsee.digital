import { expect, test, type Page } from '@playwright/test'

import { prisma, testAccounts, testNamen } from '@codeanker/api/test'

import { sessionFor } from './helpers/session'

const name = ({ firstname, lastname }: { firstname: string; lastname: string }) => `${firstname} ${lastname}`
const menue = (page: Page) => page.getByRole('navigation').first()
const veranstaltungId = async () =>
  (await prisma.veranstaltung.findFirstOrThrow({ where: { name: testNamen.veranstaltung } })).id

test.describe('Berechtigungen als System Admin', () => {
  test.use({ storageState: sessionFor('admin') })

  test('Rolle anlegen, Rechte einstellen, vergeben, entziehen und löschen', async ({ page }) => {
    await page.goto('/verwaltung/berechtigungen/rollen')
    await page.getByRole('button', { name: 'Rolle anlegen' }).click()
    const anlegen = page.getByRole('dialog', { name: 'Rolle anlegen' })
    await anlegen.getByLabel('Name').fill('Programmteam')
    await anlegen.getByRole('button', { name: 'Weiter zu den Rechten' }).click()

    await expect(page.getByRole('heading', { name: 'Programmteam' })).toBeVisible()
    await page.getByRole('radio', { name: 'Programm: Bearbeiten' }).check()
    await expect(page.getByRole('region', { name: 'Menü mit dieser Rolle' }).getByText('Programm')).toBeVisible()
    await page.getByRole('button', { name: 'Speichern' }).click()
    await expect(page.getByText('Rolle gespeichert')).toBeVisible()
    await page.reload()
    await expect(page.getByRole('radio', { name: 'Programm: Bearbeiten' })).toBeChecked()

    await page.getByRole('button', { name: 'Person hinzufügen' }).click()
    const vergeben = page.getByRole('dialog', { name: 'Rolle vergeben' })
    await vergeben.getByLabel('Person').fill('Frida')
    await page.getByRole('option', { name: /Frida Fremdling/ }).click()
    await expect(vergeben.getByText('Das kann Frida danach')).toBeVisible()
    // Vorausgewählt ist die nächste Veranstaltung, das kann eine aus einem anderen Test sein
    await vergeben.getByRole('button', { name: /entfernen$/ }).click()
    await vergeben.getByRole('button', { name: 'Veranstaltung', exact: true }).click()
    await page.getByRole('menuitem', { name: testNamen.veranstaltung }).click()
    await vergeben.getByRole('button', { name: 'Rolle vergeben' }).click()
    await expect(vergeben).toBeHidden()
    await expect(page.getByRole('region', { name: 'Personen mit dieser Rolle' }).getByText('Frida Fremdling')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Rolle löschen' })).toBeDisabled()

    await page.getByRole('link', { name: /Frida Fremdling/ }).click()
    await page.getByRole('button', { name: `Programmteam für ${testNamen.veranstaltung} ändern` }).click()
    await page.getByRole('dialog', { name: 'Rolle ändern' }).getByRole('button', { name: 'Entziehen' }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Entziehen' }).click()
    await expect(page.getByText('Rolle entzogen')).toBeVisible()

    await page.goto('/verwaltung/berechtigungen/rollen')
    await page.getByRole('link', { name: 'Programmteam bearbeiten' }).click()
    await page.getByRole('button', { name: 'Rolle löschen' }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Rolle löschen' }).click()
    await expect(page.getByText('Rolle gelöscht')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Programmteam bearbeiten' })).toHaveCount(0)
  })

  test('Vergebene Rollen filtern und das Team der Veranstaltung ansehen', async ({ page }) => {
    await page.goto('/verwaltung/berechtigungen')
    await page.getByPlaceholder('Person suchen').fill('Bruno')
    const zeilen = page.getByRole('row')
    await expect(zeilen).toHaveCount(2)
    await expect(zeilen.nth(1)).toContainText('Anmeldebüro')
    await expect(zeilen.nth(1)).toContainText(testNamen.veranstaltung)

    await page.goto(`/verwaltung/veranstaltung/${await veranstaltungId()}/einstellungen/team`)
    await expect(page.getByRole('row', { name: new RegExp(name(testAccounts.anmeldebuero)) })).toContainText(
      'ganze Veranstaltung'
    )
  })
})

test.describe('Anmeldebüro', () => {
  test.use({ storageState: sessionFor('anmeldebuero') })

  test('Sieht die Anwesenheit, hakt aber niemanden ab', async ({ page }) => {
    await page.goto(`/verwaltung/veranstaltung/${await veranstaltungId()}/anwesenheit`)
    await expect(page.getByRole('checkbox', { name: 'Momo Testkind ist da' })).toBeDisabled()
  })

  test('Sieht nur die Bereiche der Rolle, fehlende Rechte zeigen einen Hinweis', async ({ page }) => {
    await page.goto(`/verwaltung/veranstaltung/${await veranstaltungId()}`)
    await expect(page.getByRole('heading', { name: testNamen.veranstaltung })).toBeVisible()
    await expect(menue(page).getByRole('link', { name: /^Anmeldungen/ })).toBeVisible()
    for (const bereich of ['Accounts', 'Berechtigungen', 'Aktivität']) {
      await expect(menue(page).getByRole('link', { name: bereich })).toHaveCount(0)
    }
    await expect(page.getByRole('link', { name: 'Ausschreibung anlegen' })).toHaveCount(0)

    for (const adresse of [
      '/verwaltung/berechtigungen/personen',
      '/verwaltung/accounts/list',
    ]) {
      await page.goto(adresse)
      await expect(page.getByRole('heading', { name: 'Diese Seite gibt es hier nicht' })).toBeVisible()
    }
  })

  test('Einstellungen lassen sich ansehen, aber nicht ändern', async ({ page }) => {
    await page.goto(`/verwaltung/veranstaltung/${await veranstaltungId()}/einstellungen/allgemein`)
    await expect(page.getByText('Mit deiner Rolle kannst du das hier ansehen, aber nicht ändern.')).toBeVisible()
    await expect(page.getByRole('textbox', { name: /^Name/ })).toBeDisabled()
    await page.getByRole('link', { name: 'Team' }).click()
    await expect(page.getByRole('row', { name: new RegExp(name(testAccounts.anmeldebuero)) })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Person hinzufügen' })).toHaveCount(0)
  })
})

test.describe('Berechtigungen der Gliederung', () => {
  test.use({ storageState: sessionFor('gliederung') })

  test('Eine Person mit E-Mail-Adresse einladen und ihr die Rolle wieder nehmen', async ({ page }) => {
    await page.goto('/access/requests')
    await expect(page.getByRole('row', { name: new RegExp(testAccounts.gliederung.email) })).toContainText('Das bist du')
    await page.getByRole('button', { name: 'Person einladen' }).click()
    const blende = page.getByRole('dialog', { name: 'Person einladen' })
    await blende.getByLabel('Person').fill('neu@e2e.example.org')
    await blende.getByLabel('Vorname').fill('Nele')
    await blende.getByLabel('Nachname').fill('Neuling')
    await blende.getByRole('button', { name: 'Bitte wählen' }).click()
    // Nur Rollen für Gliederungen
    await expect(blende.getByRole('option')).toHaveText(['Gliederung Admin', 'Betreuung'])
    await blende.getByRole('option', { name: 'Betreuung' }).click()
    await blende.getByRole('button', { name: 'Rolle vergeben' }).click()

    await expect(page.getByRole('row', { name: /Nele Neuling/ })).toContainText('Betreuung')
    await page.getByRole('button', { name: 'Betreuung von Nele Neuling ändern' }).click()
    await page.getByRole('dialog', { name: 'Rolle ändern' }).getByRole('button', { name: 'Entziehen' }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Entziehen' }).click()
    await expect(page.getByRole('row', { name: /Nele Neuling/ })).toHaveCount(0)
  })
})
