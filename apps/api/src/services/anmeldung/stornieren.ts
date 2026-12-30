import prisma from '../../prisma.js'
import logActivity from '../../util/activity.js'
import { sendMail } from '../../util/mail.js'

/** Storniert eine Anmeldung und bestätigt das per E-Mail. Wer das darf, prüft der Aufrufer. */
export async function stornieren(anmeldungId: string, accountId: string) {
  const { person, unterveranstaltung } = await prisma.anmeldung.update({
    where: { id: anmeldungId },
    data: { status: 'STORNIERT' },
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
