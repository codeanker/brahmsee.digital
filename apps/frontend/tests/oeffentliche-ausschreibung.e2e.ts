import { expect, test } from '@playwright/test'

import { prisma, testNamen } from '@codeanker/api/test'

test('Ausschreibung und Anmeldeformular sind ohne Login erreichbar', async ({ page }) => {
  const { id } = await prisma.unterveranstaltung.findFirstOrThrow({
    where: { gliederung: { name: testNamen.gliederung }, veranstaltung: { name: testNamen.veranstaltung } },
  })

  await page.goto(`/ausschreibung/${id}`)
  await page
    .getByRole('link', { name: /^Anmelden/ })
    .first()
    .click()

  await expect(page).toHaveURL(new RegExp(`/ausschreibung/${id}/anmeldung`))
  await expect(page.getByPlaceholder('Vorname').first()).toBeVisible()
})
