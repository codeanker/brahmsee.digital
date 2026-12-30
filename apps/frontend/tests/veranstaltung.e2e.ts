import { expect, test, type Page } from '@playwright/test'

import { testNamen } from '@codeanker/api/test'

import { sessionFor } from './helpers/session'

test.describe('Veranstaltung als Admin', () => {
  test.use({ storageState: sessionFor('admin') })

  async function openVeranstaltung(page: Page) {
    await page.goto('/dashboard')
    await page.getByRole('link', { name: testNamen.veranstaltung }).click()
    await expect(page.getByRole('heading', { name: testNamen.veranstaltung, level: 1 })).toBeVisible()
  }

  const bereich = (page: Page, name: string | RegExp) =>
    page.getByRole('navigation', { name: 'Hauptmenü' }).getByRole('link', { name })

  test('Startseite trennt laufende und vergangene Veranstaltungen', async ({ page }) => {
    await page.goto('/dashboard')
    await expect(page.getByRole('link', { name: testNamen.veranstaltung })).toBeVisible()
    await expect(page.getByRole('link', { name: testNamen.vergangeneVeranstaltung })).toHaveCount(0)

    await page.getByRole('button', { name: /^Vergangen/ }).click()
    await expect(page.getByRole('link', { name: testNamen.vergangeneVeranstaltung })).toBeVisible()
  })

  test('Übersicht zeigt die Zahlen der Veranstaltung', async ({ page }) => {
    await openVeranstaltung(page)
    await expect(page.getByRole('link', { name: /^Bestätigt 1 von/ })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Zu erledigen' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Verpflegung' })).toBeVisible()

    await page.getByRole('link', { name: /^Offen/ }).click()
    await expect(page).toHaveURL(/anmeldungen\?status=OFFEN/)
    await expect(page.getByRole('row', { name: /Ylvi Testkind/ })).toBeVisible()
    await expect(page.getByRole('row', { name: /Momo Testkind/ })).toHaveCount(0)
  })

  test('Anmeldungen lassen sich nach Status filtern und öffnen', async ({ page }) => {
    await openVeranstaltung(page)
    await bereich(page, /^Anmeldungen/).click()

    await expect(page.getByRole('row', { name: /Momo Testkind/ })).toBeVisible()
    await expect(page.getByRole('row', { name: /Ylvi Testkind/ })).toBeVisible()

    await page.getByRole('button', { name: /^Bestätigt/ }).first().click()
    await expect(page.getByRole('row', { name: /Ylvi Testkind/ })).toHaveCount(0)

    await page.getByRole('row', { name: /Momo Testkind/ }).getByText('Momo Testkind').click()
    await expect(page.getByRole('heading', { name: 'Momo Testkind' })).toBeVisible()
  })

  test('Programmpunkt anlegen', async ({ page }) => {
    await openVeranstaltung(page)
    await bereich(page, 'Programm').click()
    await expect(page.getByRole('cell', { name: testNamen.programmpunkt })).toBeVisible()

    await page.getByRole('link', { name: 'Programmpunkt anlegen' }).click()
    await page.getByLabel('Titel').fill('Nachtwanderung')
    await page.getByLabel(/^Ort/).fill('Waldrand')
    await page.getByLabel('Verantwortlichkeit').fill('Crew')
    await page.getByRole('button', { name: 'Erstellen' }).click()

    await expect(page.getByRole('cell', { name: 'Nachtwanderung' })).toBeVisible()
  })

  test('Listen & Exporte liefert die Teilnehmendenliste', async ({ page }) => {
    await openVeranstaltung(page)
    await bereich(page, 'Listen & Exporte').click()

    const href = await page.getByRole('link', { name: /Teilnehmendenliste/ }).first().getAttribute('href')
    const response = await page.request.get(href!)
    expect(response.ok()).toBe(true)
    expect((await response.body()).byteLength).toBeGreaterThan(1000)
  })

  test('Einstellungen zeigen Bedingungen ohne ausführbares HTML', async ({ page }) => {
    await openVeranstaltung(page)
    await bereich(page, 'Einstellungen').click()
    await expect(page.getByLabel('Name', { exact: false }).first()).toHaveValue(testNamen.veranstaltung)

    await page.getByRole('link', { name: 'Bedingungen' }).click()
    await expect(page.getByText('Öffentliche Testbedingungen')).toBeVisible()
  })

  test('Einstellungen speichern und verwerfen', async ({ page }) => {
    await openVeranstaltung(page)
    await bereich(page, 'Einstellungen').click()

    const zielgruppe = page.getByLabel('Zielgruppe')
    await expect(page.getByLabel('Name', { exact: false }).first()).toHaveValue(testNamen.veranstaltung)
    const vorher = await zielgruppe.inputValue()

    await zielgruppe.fill('wird verworfen')
    await expect(page.getByText('Änderungen noch nicht gespeichert')).toBeVisible()
    await page.getByRole('button', { name: 'Verwerfen' }).click()
    await expect(zielgruppe).toHaveValue(vorher)

    await zielgruppe.fill('7 bis 12 Jahre')
    await page.getByRole('button', { name: 'Speichern' }).click()
    await expect(page.getByText('Änderungen noch nicht gespeichert')).toHaveCount(0)
    await page.reload()
    await expect(zielgruppe).toHaveValue('7 bis 12 Jahre')
  })

  test('Storno-Stufe anlegen', async ({ page }) => {
    await openVeranstaltung(page)
    await bereich(page, 'Einstellungen').click()
    await page.getByRole('link', { name: 'Storno' }).click()

    const zeilen = page.getByRole('row')
    await expect(page.getByRole('row', { name: /^Nach Beginn/ })).toBeVisible()
    const vorher = await zeilen.count()
    await page.getByRole('button', { name: 'Stufe hinzufügen' }).click()
    await expect(zeilen).toHaveCount(vorher + 1)

    await page.getByRole('button', { name: 'Speichern' }).click()
    await expect(page.getByText('Änderungen noch nicht gespeichert')).toHaveCount(0)
    await page.reload()
    await expect(zeilen).toHaveCount(vorher + 1)
  })

  test('Neue Veranstaltung aus Vorlage als Entwurf speichern', async ({ page }) => {
    await page.goto('/verwaltung/veranstaltung/erstellen')
    await page.locator('section').filter({ hasText: 'Übernehmen aus' }).getByRole('button').click()
    await page.getByRole('option', { name: testNamen.veranstaltung }).click()
    await expect(page.getByLabel('Zielgruppe')).not.toHaveValue('')

    await page.getByLabel(/^Name/).fill('Entwurf aus Vorlage')
    await page.getByRole('button', { name: 'Weiter' }).click()
    await expect(page.getByRole('heading', { name: 'Zeit, Ort und Plätze' })).toBeVisible()

    // Ohne Termine lässt sich auch ein Entwurf nicht speichern
    await page.getByRole('button', { name: 'Als Entwurf speichern' }).click()
    await expect(page).toHaveURL(/erstellen$/)

    for (const feld of ['Meldebeginn', 'Meldeschluss', 'Beginn', 'Ende']) {
      await page.getByRole('textbox', { name: new RegExp(`^${feld}`) }).click()
      await page.getByRole('gridcell', { name: '15', exact: true }).first().click()
    }
    await page.getByRole('button', { name: 'Als Entwurf speichern' }).click()
    await expect(page.getByRole('heading', { name: 'Entwurf aus Vorlage', level: 1 })).toBeVisible()

    await page.goto('/dashboard')
    await expect(page.getByRole('link', { name: 'Entwurf aus Vorlage' })).toHaveCount(0)
    await page.getByRole('button', { name: /^Entwürfe/ }).click()
    await expect(page.getByRole('link', { name: 'Entwurf aus Vorlage' })).toBeVisible()
  })
})

test.describe('Veranstaltung ohne Rechte', () => {
  test.use({ storageState: sessionFor('teilnehmer') })

  test('Teilnehmende landen bei ihren Anmeldungen und sehen keine Verwaltung', async ({ page }) => {
    await page.goto('/dashboard')
    await expect(page).toHaveURL(/anmeldungen/)
    await expect(page.getByRole('link', { name: 'Accounts' })).toHaveCount(0)
  })
})
