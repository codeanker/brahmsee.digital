import { expect, test } from '@playwright/test'

import { prisma } from '@codeanker/api/test'

import { eigeneAusschreibung } from './helpers/familie'
import { sessionFor } from './helpers/session'

test.use({ storageState: sessionFor('gliederung') })

test('Marketingseite schreiben, veröffentlichen und wieder verbergen', async ({ page, browser }) => {
  const { id } = await eigeneAusschreibung('marketing')
  await prisma.unterveranstaltung.update({ where: { id }, data: { veroeffentlicht: false } })
  const besuch = await (await browser.newContext({ storageState: undefined })).newPage()

  await page.goto(`/unterveranstaltung/${id}/marketing/kopfbereich`)
  await page.getByLabel('Titel *', { exact: true }).fill('Vier Nächte im Zelt')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByText('Änderungen gespeichert', { exact: true })).toBeVisible()

  await besuch.goto(`/ausschreibung/${id}`)
  await expect(besuch.getByRole('heading', { name: 'Vier Nächte im Zelt' })).toHaveCount(0)

  await page.goto(`/unterveranstaltung/${id}/marketing`)
  const schalter = page.getByRole('switch', { name: 'Seite veröffentlicht' })
  await expect(schalter).not.toBeChecked()
  await schalter.click()
  await expect(schalter).toBeChecked()
  await expect
    .poll(async () => (await prisma.unterveranstaltung.findUniqueOrThrow({ where: { id } })).veroeffentlicht)
    .toBe(true)

  await besuch.reload()
  await expect(besuch.getByRole('heading', { name: 'Vier Nächte im Zelt' })).toBeVisible()
  await besuch.context().close()
})

const landing = (id: string) =>
  prisma.unterveranstaltungLandingSettings.findUniqueOrThrow({
    where: { unterveranstaltungId: id },
    include: { miscellaneousItems: { orderBy: { position: 'asc' } } },
  })

test('Gestaltung wählen, in der Vorschau sehen und auf die Vorgabe zurücksetzen', async ({ page, browser }) => {
  const { id } = await eigeneAusschreibung('gestaltung')
  const speichern = page.getByRole('button', { name: 'Änderungen veröffentlichen' })
  const vorschau = page.getByRole('region', { name: 'Seite in der Vorschau' })
  const vorgabe = page.getByRole('region', { name: 'Vorgabe des Landesverbands' })

  await page.goto(`/unterveranstaltung/${id}/marketing/kopfbereich`)
  await page.getByLabel('Titel *', { exact: true }).fill('Ab ans Wasser')
  await page.getByRole('link', { name: 'Gestaltung', exact: true }).click()
  const farbwelt = page.getByRole('group', { name: 'Farbwelt' })
  const zeichnung = page.getByRole('group', { name: 'Zeichnung' })
  await expect(farbwelt.getByRole('radio', { checked: true })).toHaveCount(1)
  await expect(vorgabe.getByRole('button', { name: 'Zurücksetzen' })).toBeDisabled()
  const [farbweltVorgabe, zeichnungVorgabe] = await Promise.all(
    [farbwelt, zeichnung].map((gruppe) => gruppe.getByRole('radio', { checked: true }).inputValue())
  )

  // Die Pfeiltasten wechseln die Kachel, die Vorschau ändert sich sofort
  await farbwelt.getByRole('radio', { name: 'Küste' }).check()
  await farbwelt.getByRole('radio', { name: 'Küste' }).press('ArrowRight')
  await expect(farbwelt.getByRole('radio', { name: 'Herbst' })).toBeChecked()
  await expect(farbwelt.getByRole('radio', { name: 'Herbst' })).toBeFocused()
  await expect(vorschau.locator('.farbwelt-herbst').first()).toBeVisible()
  await zeichnung.getByRole('radio', { name: 'Fest' }).check()
  await expect(vorschau.locator('[data-motiv=FEST]').first()).toBeVisible()

  await page.getByRole('button', { name: 'Smartphone' }).click()
  await expect.poll(async () => (await vorschau.locator('> div').boundingBox())!.width).toBeLessThanOrEqual(390)

  // Bei „Schlicht“ gibt es keine Zeichnung zu wählen, gespeichert bleibt sie
  await page.getByRole('radio', { name: 'Schlicht' }).check()
  await expect(zeichnung).toHaveCount(0)
  await expect(vorschau.locator('[data-motiv]')).toHaveCount(0)
  await speichern.click()
  await expect(page.getByText('Die Änderungen stehen auf der Seite')).toBeVisible()
  expect(await landing(id)).toMatchObject({ seitenstil: 'SCHLICHT', farbwelt: 'HERBST', zeichnung: 'FEST' })

  const besuch = await (await browser.newContext({ storageState: undefined })).newPage()
  await besuch.goto(`/ausschreibung/${id}`)
  await expect(besuch.getByRole('heading', { name: 'Ab ans Wasser' })).toBeVisible()
  await expect(besuch.locator('html')).toHaveClass(/farbwelt-herbst/)
  await expect(besuch.locator('[data-motiv]')).toHaveCount(0)
  await besuch.context().close()

  await vorgabe.getByRole('button', { name: 'Zurücksetzen' }).click()
  await expect(farbwelt.getByRole('radio', { checked: true })).toHaveValue(farbweltVorgabe!)
  await expect(zeichnung.getByRole('radio', { checked: true })).toHaveValue(zeichnungVorgabe!)
  await speichern.click()
  await expect
    .poll(async () => {
      const { seitenstil, farbwelt, zeichnung } = await landing(id)
      return [seitenstil, farbwelt, zeichnung]
    })
    .toEqual([null, null, null])
})

test('Drei Gründe mit Überschrift und eigener Zeichnung, danach ausblenden', async ({ page }) => {
  const { id } = await eigeneAusschreibung('gruende')
  const speichern = page.getByRole('button', { name: 'Änderungen veröffentlichen' })
  await page.goto(`/unterveranstaltung/${id}/marketing/kopfbereich`)
  await page.getByLabel('Titel *', { exact: true }).fill('Komm mit')
  await page.getByRole('link', { name: 'Drei Gründe', exact: true }).click()
  await page.getByRole('textbox', { name: 'Überschrift' }).fill('Drei Gründe für den See')
  await page.getByRole('textbox', { name: 'Untertitel' }).fill('Das hat allen gefallen.')
  await page.getByLabel('Grund 1', { exact: true }).fill('Baden')
  await page.getByLabel('Grund 2', { exact: true }).fill('Mit dem Bus')

  await page.getByRole('button', { name: 'Zeichnung zu Grund 2 ändern' }).click()
  const auswahl = page.getByRole('group', { name: 'Zeichnung zu Grund 2' })
  await expect(auswahl.getByRole('radio', { checked: true })).toBeFocused()
  await auswahl.getByRole('radio', { name: 'Bus' }).check()
  await speichern.click()
  await expect(page.getByText('Die Änderungen stehen auf der Seite')).toBeVisible()
  const gespeichert = await landing(id)
  expect(gespeichert).toMatchObject({
    miscellaneousTitle: 'Drei Gründe für den See',
    miscellaneousSubtitle: 'Das hat allen gefallen.',
    miscellaneousVisible: true,
  })
  expect(gespeichert.miscellaneousItems.map(({ title, zeichnung }) => [title, zeichnung])).toEqual([
    ['Baden', null],
    ['Mit dem Bus', 'BUS'],
  ])

  await page.getByRole('switch', { name: 'Drei Gründe anzeigen' }).click()
  await speichern.click()
  await expect.poll(async () => (await landing(id)).miscellaneousVisible).toBe(false)
})
