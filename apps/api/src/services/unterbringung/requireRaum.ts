import { TRPCError } from '@trpc/server'

import prisma from '../../prisma.js'
import type { Recht } from '../../rechte.js'
import { requireVeranstaltung, type Actor } from '../../util/zugriff.js'

/** Bricht ab, wenn es die Unterkunft nicht gibt oder das Recht in ihrer Veranstaltung fehlt */
export async function requireUnterkunft(actor: Actor, recht: Recht, unterkunftId: string) {
  const unterkunft = await prisma.unterkunft.findUnique({ where: { id: unterkunftId } })
  if (unterkunft === null) throw new TRPCError({ code: 'NOT_FOUND' })
  requireVeranstaltung(actor, recht, unterkunft.veranstaltungId)
  return unterkunft
}

export async function requireRaum(actor: Actor, recht: Recht, raumId: string) {
  const raum = await prisma.schlafraum.findUnique({
    where: { id: raumId },
    include: { unterkunft: { select: { veranstaltungId: true, name: true } } },
  })
  if (raum === null) throw new TRPCError({ code: 'NOT_FOUND' })
  requireVeranstaltung(actor, recht, raum.unterkunft.veranstaltungId)
  return raum
}

/** Bricht ab, wenn eine der Ausschreibungen nicht zur Veranstaltung gehört */
export async function requireGruppen(veranstaltungId: string, gruppenIds: string[]) {
  const ids = Array.from(new Set(gruppenIds))
  const anzahl = await prisma.unterveranstaltung.count({ where: { id: { in: ids }, veranstaltungId } })
  if (anzahl !== ids.length) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Eine Gliederung gehört nicht zu dieser Veranstaltung.' })
  }
}
