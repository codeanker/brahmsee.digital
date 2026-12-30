import { expect, test } from '@playwright/test'

import { prisma, testNamen } from '@codeanker/api/test'

import { sessionFor } from './helpers/session'

const veranstaltung = () => prisma.veranstaltung.findFirstOrThrow({ where: { name: testNamen.veranstaltung } })
const ausschreibung = () =>
  prisma.unterveranstaltung.findFirstOrThrow({
    where: { gliederung: { name: testNamen.gliederung }, veranstaltung: { name: testNamen.veranstaltung } },
  })

test.describe('Als System Admin', () => {
  test.use({ storageState: sessionFor('admin') })

  test('Unterkunft anlegen, Zelte aufstellen und eine Gliederung verteilen', async ({ page }) => {
    const { id } = await veranstaltung()
    await page.goto(`/verwaltung/veranstaltung/${id}/unterbringung/unterkuenfte`)
    await page.getByRole('button', { name: 'Ort anlegen' }).first().click()
    const blende = page.getByRole('dialog', { name: 'Ort anlegen' })
    await blende.getByLabel('Name', { exact: false }).first().fill('Haus Testsee')
    await blende.getByRole('button', { name: 'Speichern' }).click()
    await expect(blende).toBeHidden()

    const neu = page.getByRole('region', { name: 'Zimmer oder Hütte hinzufügen' })
    await neu.getByRole('button', { name: /Ort/ }).click()
    await page.getByRole('option', { name: 'Haus Testsee' }).click()
    await neu.getByLabel('Bezeichnung').fill('Zimmer 1')
    await neu.getByRole('button', { name: 'Hinzufügen' }).click()
    await expect(page.getByRole('cell', { name: 'Zimmer 1' })).toBeVisible()

    await page.goto(`/verwaltung/veranstaltung/${id}/unterbringung/verteilen`)
    await page.getByLabel(new RegExp(testNamen.gliederung)).check()
    await page.getByRole('button', { name: /^In .* unterbringen/ }).first().click()
    const zuordnen = page.getByRole('dialog')
    await zuordnen.getByRole('button', { name: 'Unterbringen' }).click()
    await expect(zuordnen).toBeHidden()
    await expect(page.getByText('Noch zu verteilen:')).toHaveCount(0)

    await page.goto(`/verwaltung/veranstaltung/${id}/unterbringung/tabelle`)
    await expect(page.getByRole('row', { name: /Zimmer 1/ })).toContainText(testNamen.gliederung)
  })

  test('Zelttyp und Zelt anlegen, ändern und löschen', async ({ page }) => {
    await page.goto('/verwaltung/zelte')
    await page.getByRole('button', { name: 'Zelttypen' }).click()
    await page.getByRole('button', { name: 'Zelttyp anlegen' }).click()
    const typ = page.getByRole('dialog', { name: 'Zelttyp anlegen' })
    await typ.getByLabel('Name').fill('Jurte Test')
    await typ.getByLabel('Schlafplätze je Zelt').pressSequentially('8')
    await typ.getByRole('button', { name: 'Speichern' }).click()
    await expect(page.getByText('Zelttyp gespeichert')).toBeVisible()
    await page.keyboard.press('Escape')

    await page.getByRole('link', { name: 'Zelt hinzufügen' }).click()
    const zelt = page.getByRole('dialog', { name: 'Zelt hinzufügen' })
    await zelt.getByRole('button', { name: /Zelttyp/ }).click()
    await page.getByRole('option', { name: 'Jurte Test' }).click()
    await expect(zelt.getByText('Diese Werte kommen aus dem Zelttyp.')).toBeVisible()
    await zelt.getByRole('button', { name: 'Speichern' }).click()
    await expect(zelt).toBeHidden()

    const zeile = page.getByRole('row', { name: /Jurte Test/ })
    await expect(zeile).toContainText('nicht eingeplant')
    await zeile.click()
    const bearbeiten = page.getByRole('dialog', { name: 'Jurte Test vom Landesverband' })
    await bearbeiten.getByRole('button', { name: /Zustand/ }).click()
    await page.getByRole('option', { name: 'Defekt' }).click()
    await bearbeiten.getByLabel('Was ist kaputt?').fill('Stange gebrochen')
    await bearbeiten.getByRole('button', { name: 'Speichern' }).click()
    await expect(zeile).toContainText('Stange gebrochen')

    await zeile.click()
    await bearbeiten.getByRole('button', { name: 'Löschen' }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Löschen' }).click()
    await expect(zeile).toHaveCount(0)
  })

  test('Essensorte und Schichten festlegen und eine Gliederung einteilen', async ({ page }) => {
    const { id } = await veranstaltung()
    await page.goto(`/verwaltung/veranstaltung/${id}/verpflegung/essensplanung`)
    await page.getByRole('button', { name: 'Orte und Schichten festlegen' }).click()
    const blende = page.getByRole('dialog', { name: 'Orte und Schichten' })
    await expect(page.getByRole('button', { name: 'Orte und Schichten festlegen' })).toHaveCount(0)
    await expect(blende.getByLabel('Essensort').first()).toBeFocused()
    await blende.getByLabel('Essensort').first().fill('Speisesaal')
    await blende.getByLabel('Plätze').first().pressSequentially('50')
    await blende.getByRole('button', { name: /Schicht hinzufügen.*Abendessen/ }).click()
    await blende.getByLabel('Abendessen von').fill('18')
    await blende.getByLabel('Abendessen bis').fill('18:45')
    await blende.getByRole('button', { name: 'Speichern' }).click()
    await expect(blende).toBeHidden()

    await page.getByRole('combobox', { name: `Essensort für ${testNamen.gliederung}` }).click()
    await page.getByRole('option', { name: 'Speisesaal' }).click()
    await expect(page.getByText('Abendessen fehlt')).toBeVisible()
    const feld = page.getByRole('button', { name: `${testNamen.gliederung}, Abendessen 18:00 bis 18:45` })
    await feld.click()
    await expect(feld).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByText('Abendessen fehlt')).toHaveCount(0)

    await page.goto(`/verwaltung/veranstaltung/${id}/verpflegung`)
    await page.getByRole('link', { name: 'Abendessen' }).first().click()
    await expect(page.getByRole('row', { name: /18:00 bis 18:45/ })).toContainText(testNamen.gliederung)
  })

  test('Unverträglichkeiten filtern, der Filter steht in der Adresse', async ({ page }) => {
    const { id } = await veranstaltung()
    const { id: anmeldungId, personId } = await prisma.anmeldung.findFirstOrThrow({ where: { person: { firstname: 'Momo' } } })
    await prisma.person.update({
      where: { id: personId },
      data: { nahrungsmittelIntoleranzen: ['LAKTOSE', 'GLUTEN'], weitereIntoleranzen: ['Nüsse'] },
    })
    await page.goto(`/verwaltung/veranstaltung/${id}/verpflegung`)
    await page.getByRole('link', { name: '1 Ohne Laktose, Namen anzeigen' }).first().click()
    await expect(page).toHaveURL(/unvertraeglichkeiten\?art=LAKTOSE$/)

    // Eine Zeile je Person, alle Angaben nebeneinander
    const zeile = page.getByRole('row', { name: /Momo Testkind/ })
    await expect(zeile).toHaveCount(1)
    for (const angabe of ['Laktose', 'Gluten', 'Nüsse']) await expect(zeile.getByText(angabe, { exact: true })).toBeVisible()

    const schnellfilter = page.getByRole('group', { name: 'Unverträglichkeit' })
    await schnellfilter.getByRole('button', { name: 'Schweinefleisch 0' }).click()
    await expect(zeile).toHaveCount(0)
    await schnellfilter.getByRole('button', { name: 'Weitere 1' }).click()
    await page.getByRole('button', { name: 'Nach Gliederung filtern' }).click()
    await page.getByRole('checkbox', { name: testNamen.gliederung }).check()
    await expect(page).toHaveURL(/art=WEITERE&gliederung=/)
    await page.reload()
    await expect(schnellfilter.getByRole('button', { name: 'Weitere 1' })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('link', { name: 'Als Excel' })).toHaveAttribute('href', /unvertraeglichkeiten.*art=WEITERE&gliederung=/)

    await zeile.click()
    await expect(page).toHaveURL(new RegExp(anmeldungId))
  })
})

test.describe('Als Admin einer Gliederung', () => {
  test.use({ storageState: sessionFor('gliederung') })

  test('Sieht die eigene Verpflegung, aber weder Unterbringung noch Essensplanung', async ({ page }) => {
    const [{ id }, eigene] = await Promise.all([veranstaltung(), ausschreibung()])
    await page.goto(`/unterveranstaltung/${eigene.id}`)
    const menue = page.getByRole('navigation').first()
    await expect(menue.getByRole('link', { name: 'Unterbringung' })).toHaveCount(0)
    await menue.getByRole('link', { name: 'Verpflegung' }).click()
    await expect(page.getByText('1 bestätigte Person von euch')).toBeVisible()
    await expect(page.getByText(testNamen.fremdeGliederung)).toHaveCount(0)

    await page.goto(`/verwaltung/veranstaltung/${id}/unterbringung`)
    await expect(page.getByText('Noch zu verteilen')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Ort anlegen' })).toHaveCount(0)
  })
})

test.describe('Anmeldebüro', () => {
  test.use({ storageState: sessionFor('anmeldebuero') })

  test('Hat keinen Zugriff auf den Zeltbestand', async ({ page }) => {
    await page.goto('/verwaltung/zelte')
    await expect(page.getByRole('button', { name: 'Zelttypen' })).toHaveCount(0)
    await expect(page.getByText(testNamen.zelttyp)).toHaveCount(0)
  })
})
