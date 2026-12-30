import { TRPCError } from '@trpc/server'

import prisma from '../../prisma.js'

/**
 * Bricht ab, wenn eine Mahlzeit nicht zur Veranstaltung gehört oder eine Nacht außerhalb liegt. Die Nacht zählt zu
 * dem Tag, an dem sie beginnt, die Nacht nach dem letzten Tag gibt es also nicht.
 */
export async function requireVerpflegungOfVeranstaltung(
  veranstaltungId: string,
  { mahlzeitenIds = [], uebernachtungsTage = [] }: { mahlzeitenIds?: string[]; uebernachtungsTage?: Date[] }
) {
  const ids = Array.from(new Set(mahlzeitenIds))
  const [count, { beginn, ende }] = await Promise.all([
    prisma.mahlzeit.count({ where: { veranstaltungId, id: { in: ids } } }),
    prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltungId }, select: { beginn: true, ende: true } }),
  ])
  if (count !== ids.length) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Eine Mahlzeit gehört nicht zu dieser Veranstaltung.' })
  }
  if (uebernachtungsTage.some((tag) => tag < beginn || tag >= ende)) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Eine Übernachtung liegt außerhalb der Veranstaltung.' })
  }
}
