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
