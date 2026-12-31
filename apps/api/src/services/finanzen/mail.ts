import type { ReisekostenStand } from '@prisma/client'

import { formatCent } from '@codeanker/helpers'

import prisma from '../../prisma.js'
import { sendMail } from '../../util/mail.js'
import { sendeAutomatisch } from '../email/automatisch.js'
import { ladeAussehen, rahmenFuer } from '../email/aussehen.js'

type Ergebnis = {
  stand: Extract<ReisekostenStand, 'FREIGEGEBEN' | 'ZURUECKGEGEBEN' | 'ABGELEHNT'>
  betreff: string
  betrag: number
  nachricht?: string
  /** Seite, auf der die Person etwas ändern kann */
  link?: string
}

const texte: Record<Exclude<Ergebnis['stand'], 'FREIGEGEBEN'>, { subject: string; text: string }> = {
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
  const grund = `Du bekommst diese E-Mail, weil du bei „${name}“ in der Crew bist.`
  if (stand === 'FREIGEGEBEN') {
    await sendeAutomatisch({
      anlass: 'REISEKOSTEN_FREIGEGEBEN',
      veranstaltungId,
      an: person.email,
      werte: {
        texte: {
          vorname: person.firstname,
          gliederung: 'Schleswig-Holstein',
          betreffDerAbrechnung: betreff,
          betrag: formatCent(betrag),
          auszahlung: 'in den nächsten Tagen',
          nachricht,
        },
        links: {},
        grund,
      },
    })
    return
  }
  const { subject, text } = texte[stand]
  const aussehen = await ladeAussehen(veranstaltungId)
  await sendMail({
    to: person.email,
    subject,
    categories: ['finanzen', 'erstattung'],
    template: 'erstattung',
    rahmen: { ...rahmenFuer(aussehen, { veranstaltung: name, titelbild: 'ohne', grund }), mitAnrede: true },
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
