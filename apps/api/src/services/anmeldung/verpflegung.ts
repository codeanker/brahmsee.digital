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

const tag = 24 * 60 * 60 * 1000

/** Alle Mahlzeiten und Übernachtungen. Das gilt, solange niemand etwas abwählt. */
export async function volleTeilnahme(veranstaltungId: string) {
  const { beginn, ende, mahlzeiten } = await prisma.veranstaltung.findUniqueOrThrow({
    where: { id: veranstaltungId },
    select: { beginn: true, ende: true, mahlzeiten: { select: { id: true } } },
  })
  const naechte = Math.round((ende.getTime() - beginn.getTime()) / tag)
  return {
    mahlzeiten: { connect: mahlzeiten },
    uebernachtungsTage: Array.from({ length: naechte }, (_, i) => new Date(beginn.getTime() + i * tag)),
  }
}
