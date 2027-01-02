import { expect, test, type Page } from '@playwright/test'

import { prisma, testNamen } from '@codeanker/api/test'

import { eigeneAusschreibung } from './helpers/familie'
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

    await page.getByRole('button', { name: 'Programmpunkt anlegen' }).click()
    const formular = page.getByRole('region', { name: 'Neuer Programmpunkt' })
    await formular.getByLabel('Titel').fill('Nachtwanderung')
    await formular.getByLabel('Beginn').fill('22:00')
    await formular.getByLabel('Ende').fill('00:30')
    await expect(formular.getByText('Endet am nächsten Tag')).toBeVisible()
    await formular.getByLabel(/^Ort/).fill('Waldrand')
    await formular.getByLabel('Verantwortlich').fill('Crew')
    await formular.getByRole('button', { name: 'Speichern' }).click()

    const zeile = page.getByRole('row', { name: /Nachtwanderung/ })
    await expect(zeile).toContainText('00:30')

    // Nach dem Filtern bleibt nur der passende Punkt stehen
    await page.getByRole('button', { name: 'Nach Ort filtern' }).click()
    await page.getByRole('checkbox', { name: 'Waldrand' }).check()
    await expect(page.getByRole('cell', { name: testNamen.programmpunkt })).toHaveCount(0)
    await page.keyboard.press('Escape')

    await zeile.click()
    await page.getByRole('region', { name: 'Programmpunkt bearbeiten' }).getByRole('button', { name: 'Löschen' }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Löschen' }).click()
    await expect(zeile).toHaveCount(0)
  })

  test('Feld aus Vorlage anlegen, sortieren und löschen', async ({ page }) => {
    const { id: veranstaltungId } = await prisma.veranstaltung.findFirstOrThrow({
      where: { name: testNamen.veranstaltung },
    })
    const vermerk = await prisma.customField.create({
      data: { name: 'Vermerk', type: 'BASIC_INPUT', order: 1, positions: ['INTERN_ANMELDUNG'], veranstaltungId },
    })
    await openVeranstaltung(page)
    await bereich(page, 'Einstellungen').click()
    await page.getByRole('link', { name: 'Felder' }).click()

    await page.getByRole('button', { name: 'Vorlage nutzen' }).click()
    await page.getByRole('menuitem', { name: 'Fahrerlaubnis' }).click()
    const neu = page.getByRole('region', { name: 'Neues Feld' })
    await expect(neu.getByLabel('Name')).toHaveValue('Fahrerlaubnis')
    await expect(neu.getByRole('textbox', { name: /^Option/ })).toHaveCount(10)
    // Die Frage soll nicht in den Anmeldungen anderer Tests auftauchen
    await neu.getByLabel('Im öffentlichen Anmeldeformular').uncheck()
    await neu.getByLabel('In der Verwaltung').uncheck()
    await neu.getByRole('button', { name: 'Speichern' }).click()
    await expect(neu.getByRole('alert')).toContainText('mindestens an einer Stelle')
    await neu.getByLabel('In der Verwaltung').check()
    await neu.getByRole('button', { name: 'Speichern' }).click()

    const felder = page.getByRole('listitem').filter({ has: page.getByRole('button', { name: /verschieben/ }) })
    await expect(felder.last()).toContainText('Fahrerlaubnis')
    await expect(felder.last()).toContainText('Nur intern')
    const anzahl = await felder.count()

    await page.getByRole('button', { name: /^Fahrerlaubnis verschieben/ }).focus()
    await page.keyboard.press('ArrowUp')
    await expect(felder.nth(anzahl - 2)).toContainText('Fahrerlaubnis')
    await expect
      .poll(() => prisma.customField.findFirst({ where: { name: 'Fahrerlaubnis' }, select: { order: true } }))
      .toEqual({ order: anzahl - 1 })

    await page.getByRole('button', { name: 'Aktionen für Fahrerlaubnis' }).click()
    await page.getByRole('menuitem', { name: 'Löschen' }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Löschen' }).click()
    await expect(felder).toHaveCount(anzahl - 1)
    await prisma.customField.delete({ where: { id: vermerk.id } })
  })

  test('Anmeldelink für eine Ausschreibung erstellen', async ({ page }) => {
    await openVeranstaltung(page)
    await bereich(page, 'Einstellungen').click()
    await page.getByRole('link', { name: 'Anmeldelinks' }).click()

    await page.getByRole('button', { name: 'Anmeldelink erstellen' }).click()
    const blende = page.getByRole('dialog', { name: 'Anmeldelink erstellen' })
    await blende.getByRole('button', { name: /^Ausschreibung|Bitte wählen/ }).click()
    await page.getByRole('option', { name: testNamen.gliederung }).click()
    await expect(blende.getByText(/Der Link umgeht die Platzgrenze/)).toBeVisible()
    await blende.getByLabel('Bemerkung').fill('Ersatz für Absage')
    await blende.getByRole('button', { name: 'Link erstellen' }).click()
    await expect(blende.getByRole('textbox', { name: 'Anmeldelink' })).toHaveValue(/anmeldung\?token=/)
    await blende.getByRole('button', { name: 'Fertig' }).click()
    await expect(page.getByRole('row', { name: /Ersatz für Absage/ })).toContainText('Offen')
  })

  test('Listen & Exporte liefert die Teilnehmendenliste', async ({ page }) => {
    await openVeranstaltung(page)
    await bereich(page, 'Listen & Exporte').click()

    await expect(page.getByText('1 Person ist enthalten')).toBeVisible()
    await page.getByRole('button', { name: 'Bestätigt' }).click()
    await page.getByRole('option', { name: 'Offen' }).click()

    const link = page.getByRole('link', { name: 'Teilnehmendenliste herunterladen' })
    await expect(link).toHaveAttribute('href', /status=OFFEN/)
    const response = await page.request.get((await link.getAttribute('href'))!)
    expect(response.ok()).toBe(true)
    expect((await response.body()).byteLength).toBeGreaterThan(1000)

    await page.reload()
    const zuletzt = page.locator('section').filter({ hasText: 'Zuletzt heruntergeladen' })
    await expect(zuletzt.getByRole('listitem').first()).toContainText('Teilnehmendenliste')
  })

  test('Anwesenheit abhaken, zurücknehmen und spätere Ankunft eintragen', async ({ page }) => {
    await openVeranstaltung(page)
    await bereich(page, 'Anwesenheit').click()

    // Offene Anmeldungen stehen nicht auf der Liste
    const haken = page.getByRole('checkbox', { name: 'Momo Testkind ist da' })
    await expect(haken).toHaveAttribute('aria-checked', 'false')
    await expect(page.getByText('Ylvi Testkind')).toHaveCount(0)

    await page.getByRole('button', { name: 'Ankunft von Momo Testkind ändern' }).click()
    await page.getByRole('dialog').getByLabel('Kommt gegen').fill('18:00')
    await page.getByRole('dialog').getByRole('button', { name: 'Speichern' }).click()
    await expect(page.getByRole('row', { name: /Momo Testkind/ })).toContainText('Kommt gegen 18 Uhr')

    const download = page.waitForEvent('download')
    await page.getByRole('link', { name: 'Fehlende exportieren' }).click()
    expect((await download).suggestedFilename()).toMatch(/-Fehlende\.xlsx$/)

    await page.getByRole('button', { name: 'Alle abhaken' }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Abhaken' }).click()
    await expect(page.getByText('1 von 1 da', { exact: true })).toBeVisible()

    // Der Stand liegt auf dem Server und übersteht das Neuladen
    await page.reload()
    await expect(haken).toHaveAttribute('aria-checked', 'true')
    const gespeichert = page.waitForResponse((r) => r.url().includes('anwesenheit.abhaken') && r.ok())
    await haken.click()
    await gespeichert
    await page.reload()
    await expect(haken).toHaveAttribute('aria-checked', 'false')
  })

  test('Einstellungen zeigen Bedingungen ohne ausführbares HTML', async ({ page }) => {
    await openVeranstaltung(page)
    await bereich(page, 'Einstellungen').click()
    await expect(page.getByLabel('Name', { exact: false }).first()).toHaveValue(testNamen.veranstaltung)

    await page.getByRole('link', { name: 'Bedingungen' }).click()
    await expect(page.getByText('Öffentliche Testbedingungen')).toBeVisible()
  })

  test('Aussehen der öffentlichen Seite vorgeben', async ({ page }) => {
    const { id } = await eigeneAusschreibung('vorgabe')
    const { veranstaltungId } = await prisma.unterveranstaltung.update({
      where: { id },
      data: { veranstaltung: { update: { art: 'LEHRGANG' } } },
    })
    const vorgabe = () =>
      prisma.veranstaltung.findUniqueOrThrow({
        where: { id: veranstaltungId },
        select: { seitenstil: true, farbwelt: true, zeichnung: true },
      })
    const waehle = async (feld: RegExp, wert: string) => {
      await page.getByRole('region', { name: 'Öffentliche Seite' }).getByRole('button', { name: feld }).click()
      await page.getByRole('option', { name: wert }).click()
      await page.getByRole('button', { name: 'Speichern' }).click()
    }

    await page.goto(`/verwaltung/veranstaltung/${veranstaltungId}/einstellungen`)
    await expect(page.getByRole('button', { name: /^Farbwelt/ })).toContainText('Nach Art (Herbst)')
    await expect(page.getByRole('button', { name: /^Zeichnung/ })).toContainText('Nach Art (Haus)')
    await waehle(/^Farbwelt/, 'Winter')
    await expect.poll(vorgabe).toEqual({ seitenstil: null, farbwelt: 'WINTER', zeichnung: null })

    // Die Seite der Gliederung ohne eigene Auswahl übernimmt es
    await page.goto(`/ausschreibung/${id}/anmeldung`)
    await expect(page.locator('html')).toHaveClass(/farbwelt-winter/)

    await page.goto(`/verwaltung/veranstaltung/${veranstaltungId}/einstellungen`)
    await waehle(/^Farbwelt/, 'Nach Art (Herbst)')
    await expect.poll(vorgabe).toEqual({ seitenstil: null, farbwelt: null, zeichnung: null })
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

  test('Teilnehmende landen auf ihrer Startseite und sehen keine Verwaltung', async ({ page }) => {
    await page.goto('/dashboard')
    await expect(page).toHaveURL(/\/start$/)
    await expect(page.getByRole('link', { name: 'Accounts' })).toHaveCount(0)
  })
})
