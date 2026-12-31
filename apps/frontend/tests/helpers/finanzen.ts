import { createTestAccount, prisma } from '@codeanker/api/test'
import { dayjs } from '@codeanker/helpers'

import { eigeneAusschreibung } from './familie'

/** Kleinstes gültiges PNG, der Inhalt des Belegs spielt keine Rolle */
export const belegfoto = {
  name: 'beleg.png',
  mimeType: 'image/png',
  buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64'),
}

const vorTagen = (tage: number) => new Date(`${dayjs().subtract(tage, 'day').format('YYYY-MM-DD')}T00:00:00Z`)

/** Eine Veranstaltung, die gerade vorbei ist, mit einem Crewmitglied samt Konto */
export async function abgeschlosseneVeranstaltung(name: string) {
  const { id: ausschreibungId, gliederungId, veranstaltung } = await eigeneAusschreibung(name)
  const { id: veranstaltungId, meldebeginn, meldeschluss } = await prisma.veranstaltung.update({
    where: { id: (await prisma.veranstaltung.findFirstOrThrow({ where: { name: veranstaltung } })).id },
    data: { beginn: vorTagen(8), ende: vorTagen(5) },
  })
  const email = `${name}@e2e.example.org`
  const account = await createTestAccount({ email, firstname: 'Carlo', lastname: 'Crewmann', role: 'USER' })
  const { id: anmeldungId } = await prisma.anmeldung.create({
    data: {
      status: 'BESTAETIGT',
      person: { connect: { id: account.personId } },
      unterveranstaltung: {
        create: { type: 'CREW', maxTeilnehmende: 20, teilnahmegebuehr: 0, meldebeginn, meldeschluss, veranstaltungId, gliederungId },
      },
    },
  })
  return { ausschreibungId, gliederungId, veranstaltungId, veranstaltung, email, account, anmeldungId, hin: vorTagen(8), rueck: vorTagen(5) }
}
