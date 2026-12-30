import { expect, test } from '@playwright/test'

import { prisma, testNamen } from '@codeanker/api/test'

test.describe('Öffentliche Ausschreibung ohne Login', () => {
  test('Seite und Anmeldeformular sind erreichbar', async ({ page }) => {
    const { id } = await prisma.unterveranstaltung.findFirstOrThrow({
      where: { gliederung: { name: testNamen.gliederung }, veranstaltung: { name: testNamen.veranstaltung } },
    })

    await page.goto(`/ausschreibung/${id}`)
    await expect(page.getByRole('link', { name: /Anmelden/ }).first()).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`/ausschreibung/${id}$`))

    await page.goto(`/ausschreibung/${id}/anmeldung`)
    await expect(page.getByPlaceholder('Vornamen eingeben')).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`/ausschreibung/${id}/anmeldung$`))
  })
})
