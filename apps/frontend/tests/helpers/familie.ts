import type { Page } from '@playwright/test'

import { createTestAccount, prisma, testNamen } from '@codeanker/api/test'
import { dayjs } from '@codeanker/helpers'

import { codeAnfordern, codeEingeben } from './session'

/**
 * Meldet ein eigenes Konto mit den Kindern Nele (bestätigt) und Ole (offen) an. Auch die Veranstaltung gehört nur
 * diesem Test, sonst ändern sich die Zahlen, die andere Tests auf der gemeinsamen prüfen.
 */
export async function loginAlsFamilie(page: Page, name: string) {
  const email = `${name}@e2e.example.org`
  const account = await createTestAccount({ email, firstname: 'Fenja', lastname: 'Familie', role: 'USER' })
  const { id: gliederungId } = await prisma.gliederung.findFirstOrThrow({ where: { name: testNamen.gliederung } })
  const { ortId, hostnameId, meldebeginn, meldeschluss, beginn, ende } = await prisma.veranstaltung.findFirstOrThrow({
    where: { name: testNamen.veranstaltung },
  })
  const veranstaltung = `Familienfreizeit ${name}`
  const { id: unterveranstaltungId } = await prisma.unterveranstaltung.create({
    data: {
      gliederung: { connect: { id: gliederungId } },
      maxTeilnehmende: 20,
      teilnahmegebuehr: 50,
      meldebeginn,
      meldeschluss,
      veranstaltung: {
        create: {
          name: veranstaltung,
          beginn,
          ende,
          meldebeginn,
          meldeschluss,
          maxTeilnehmende: 40,
          teilnahmegebuehr: 50,
          ortId,
          hostnameId,
          programmPunkte: {
            create: {
              name: 'Nachtwanderung',
              location: 'Waldrand',
              responsible: 'Crew',
              startingAt: dayjs(beginn).hour(21).toDate(),
              endingAt: dayjs(beginn).hour(23).toDate(),
            },
          },
        },
      },
    },
  })
  const anmelden = (firstname: string, status: 'OFFEN' | 'BESTAETIGT') =>
    prisma.anmeldung.create({
      data: {
        unterveranstaltung: { connect: { id: unterveranstaltungId } },
        account: { connect: { id: account.id } },
        status,
        person: {
          create: {
            firstname,
            lastname: 'Familie',
            email,
            telefon: '+49 4300 000003',
            birthday: new Date('2016-02-03'),
            gliederung: { connect: { id: gliederungId } },
          },
        },
      },
    })
  const [nele, ole] = await Promise.all([anmelden('Nele', 'BESTAETIGT'), anmelden('Ole', 'OFFEN')])
  await codeEingeben(page, await codeAnfordern(page, email))
  await page.waitForURL(/\/start$/)
  return { email, account, veranstaltung, nele, ole }
}
