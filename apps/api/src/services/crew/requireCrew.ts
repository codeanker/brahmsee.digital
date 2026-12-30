import { TRPCError } from '@trpc/server'

import prisma from '../../prisma.js'
import type { Recht } from '../../rechte.js'
import { requireVeranstaltung, type Actor } from '../../util/zugriff.js'

/** Bricht ab, wenn die Anmeldung nicht zur bestätigten Crew gehört oder das Recht in der Veranstaltung fehlt */
export async function requireCrewAnmeldung(actor: Actor, recht: Recht, anmeldungId: string) {
  const anmeldung = await prisma.anmeldung.findFirst({
    where: { id: anmeldungId, status: 'BESTAETIGT', unterveranstaltung: { type: 'CREW' } },
    select: {
      id: true,
      anreise: true,
      abreise: true,
      uebernachtungsTage: true,
      schlafraumId: true,
      unterveranstaltungId: true,
      mahlzeiten: { select: { id: true } },
      unterveranstaltung: { select: { veranstaltungId: true } },
    },
  })
  if (anmeldung === null) throw new TRPCError({ code: 'NOT_FOUND' })
  const { veranstaltungId } = anmeldung.unterveranstaltung
  requireVeranstaltung(actor, recht, veranstaltungId)
  return { ...anmeldung, veranstaltungId }
}

export async function requireAufgabe(veranstaltungId: string, aufgabeId: string) {
  if ((await prisma.crewAufgabe.count({ where: { id: aufgabeId, veranstaltungId } })) === 0) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Diese Aufgabe gibt es nicht mehr.' })
  }
}
