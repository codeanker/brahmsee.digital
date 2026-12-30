import type { Prisma } from '@prisma/client'

import prisma from '../../prisma.js'
import logActivity from '../../util/activity.js'
import { sendMail } from '../../util/mail.js'
import { heute } from '../../util/zugriff.js'

type Angaben = Pick<Prisma.AnmeldungUncheckedUpdateManyInput, 'abmeldegrund' | 'stornoAbweichend' | 'abweichungBegruendung'> & {
  abgemeldetAm: Date
}

/**
 * Storniert eine Anmeldung und bestätigt das per E-Mail. Wer das darf, prüft der Aufrufer. Das Abmeldedatum steht nur
 * bei bestätigten Anmeldungen, ohne Bestätigung fällt kein Storno an.
 */
export async function stornieren(anmeldungId: string, accountId: string, angaben: Angaben = { abgemeldetAm: heute() }) {
  const { count } = await prisma.anmeldung.updateMany({
    where: { id: anmeldungId, status: 'BESTAETIGT' },
    data: { ...angaben, status: 'STORNIERT' },
  })
  if (count === 0) {
    const offene = await prisma.anmeldung.updateMany({
      where: { id: anmeldungId, status: { not: 'STORNIERT' } },
      data: { status: 'STORNIERT', abgemeldetAm: null },
    })
    // Jemand anderes war schneller, die E-Mail ist schon unterwegs
    if (offene.count === 0) return
  }
  const { person, unterveranstaltung } = await prisma.anmeldung.findUniqueOrThrow({
    where: { id: anmeldungId },
    select: {
      person: {
        select: { firstname: true, lastname: true, email: true, gliederung: { select: { name: true } } },
      },
      unterveranstaltung: {
        select: {
          gliederung: { select: { name: true } },
          veranstaltung: { select: { name: true, hostname: { select: { hostname: true } } } },
        },
      },
    },
  })

  await logActivity({
    type: 'UPDATE',
    description: 'Anmeldung storniert',
    subjectType: 'anmeldung',
    subjectId: anmeldungId,
    causerId: accountId,
  })

  await sendMail({
    to: person.email,
    subject: 'Anmeldung storniert',
    categories: ['anmeldung', 'storno'],
    template: 'registration-canceled',
    variables: {
      name: `${person.firstname} ${person.lastname}`,
      gliederung: person.gliederung?.name ?? unterveranstaltung.gliederung.name,
      veranstaltung: unterveranstaltung.veranstaltung.name,
      hostname: unterveranstaltung.veranstaltung.hostname?.hostname ?? 'brahmsee.digital',
    },
  })
}
