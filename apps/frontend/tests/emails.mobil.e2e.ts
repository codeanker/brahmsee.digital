import { expect, test } from '@playwright/test'

import { prisma, testNamen } from '@codeanker/api/test'

import { ueberstand } from './helpers/seiten'
import { sessionFor } from './helpers/session'

test.use({ storageState: sessionFor('admin') })

test('E-Mail auf dem Smartphone schreiben und prüfen', async ({ page }) => {
  const { id } = await prisma.veranstaltung.findFirstOrThrow({ where: { name: testNamen.veranstaltung } })
  await page.goto(`/verwaltung/veranstaltung/${id}/e-mails/gesendet`)
  await page.getByRole('link', { name: 'E-Mail schreiben' }).click()
  await page.getByRole('textbox', { name: /^Betreff/ }).fill('Vom Smartphone')
  await page.getByRole('textbox', { name: 'Text', exact: true }).click()
  await page.keyboard.type('Bald geht es los.')
  await page.getByRole('button', { name: 'Weiter zum Prüfen' }).click()
  await expect(page.getByRole('button', { name: 'Jetzt senden' })).toBeVisible()
  expect(await ueberstand(page)).toEqual([])

  await page.goto(`/verwaltung/veranstaltung/${id}/e-mails/aussehen`)
  await expect(page.getByRole('link', { name: 'Aussehen' })).toBeInViewport({ ratio: 1 })
  await page.getByRole('button', { name: 'Smartphone' }).click()
  expect(await ueberstand(page)).toEqual([])
})
