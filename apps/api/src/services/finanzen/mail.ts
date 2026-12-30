import type { ReisekostenStand } from '@prisma/client'

import { formatCent } from '@codeanker/helpers'

import prisma from '../../prisma.js'
import { sendMail } from '../../util/mail.js'

type Ergebnis = {
  stand: Extract<ReisekostenStand, 'FREIGEGEBEN' | 'ZURUECKGEGEBEN' | 'ABGELEHNT'>
  betreff: string
  betrag: number
  nachricht?: string
  /** Seite, auf der die Person etwas ändern kann */
  link?: string
}

const texte: Record<Ergebnis['stand'], { subject: string; text: string }> = {
  FREIGEGEBEN: { subject: 'Deine Abrechnung ist freigegeben', text: 'ist freigegeben. Wir überweisen dir den Betrag in den nächsten Tagen.' },
  ZURUECKGEGEBEN: { subject: 'Zu deiner Abrechnung fehlt noch etwas', text: 'kannst du noch einmal ändern und neu einreichen.' },
  ABGELEHNT: { subject: 'Deine Abrechnung ist abgelehnt', text: 'haben wir abgelehnt.' },
}

/** Sagt jemandem aus der Crew, was aus der Auslage oder den Reisekosten geworden ist */
export async function meldeErstattung(
  veranstaltungId: string,
  person: { email: string; firstname: string },
  { stand, betreff, betrag, nachricht, link }: Ergebnis
) {
  const { name, hostname } = await prisma.veranstaltung.findUniqueOrThrow({
    where: { id: veranstaltungId },
    select: { name: true, hostname: { select: { hostname: true } } },
  })
  const { subject, text } = texte[stand]
  await sendMail({
    to: person.email,
    subject,
    categories: ['finanzen', 'erstattung'],
    template: 'erstattung',
    variables: {
      name: person.firstname,
      gliederung: 'Schleswig-Holstein',
      veranstaltung: name,
      hostname: hostname?.hostname ?? 'brahmsee.digital',
      betreff,
      betrag: formatCent(betrag),
      text,
      nachricht: nachricht ?? '',
      link: link ?? '',
    },
  })
}
