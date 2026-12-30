import { test as setup } from '@playwright/test'

import { testAccounts, type TestAccount } from '@codeanker/api/test'

import { loginAs, sessionFor } from './helpers/session'

for (const account of Object.keys(testAccounts) as TestAccount[]) {
  setup(`Anmeldung speichern: ${account}`, async ({ page }) => {
    await loginAs(page, account)
    await page.context().storageState({ path: sessionFor(account) })
  })
}
