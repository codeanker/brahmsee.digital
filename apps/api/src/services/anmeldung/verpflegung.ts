import type { UnterveranstaltungType } from '@prisma/client'
import { TRPCError } from '@trpc/server'

import prisma from '../../prisma.js'
import { naechteVon } from '../crew/aufenthalt.js'

/** Die Crew ist ab dem Aufbau da, Gliederungen von Anfang bis Ende der Veranstaltung */
async function ladeZeitraum(veranstaltungId: string, type: UnterveranstaltungType) {
  const { beginn, ende, aufbauBeginn, mahlzeiten } = await prisma.veranstaltung.findUniqueOrThrow({
    where: { id: veranstaltungId },
    select: {
      beginn: true,
      ende: true,
      aufbauBeginn: true,
      mahlzeiten: { where: type === 'CREW' ? {} : { nurCrew: false }, select: { id: true, type: true, date: true } },
    },
  })
  return { von: type === 'CREW' ? (aufbauBeginn ?? beginn) : beginn, beginn, ende, mahlzeiten }
}

type Ausschreibung = { veranstaltungId: string; type: UnterveranstaltungType }

/**
 * Bricht ab, wenn eine Mahlzeit nicht zur Veranstaltung gehört oder ein Tag außerhalb liegt. Die Nacht zählt zu dem Tag,
 * an dem sie beginnt, die Nacht nach dem letzten Tag gibt es also nicht. An- und Abreise wählt nur die Crew.
 */
export async function requireVerpflegungOfVeranstaltung(
  { veranstaltungId, type }: Ausschreibung,
  angaben: { mahlzeitenIds?: string[]; uebernachtungsTage?: Date[]; anreise?: Date | null; abreise?: Date | null }
) {
  const { mahlzeitenIds = [], uebernachtungsTage = [], anreise, abreise } = angaben
  const { von, ende, mahlzeiten } = await ladeZeitraum(veranstaltungId, type)
  const bekannt = new Set(mahlzeiten.map(({ id }) => id))
  if (mahlzeitenIds.some((id) => !bekannt.has(id))) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Eine Mahlzeit gehört nicht zu dieser Veranstaltung.' })
  }
  if (uebernachtungsTage.some((tag) => tag < von || tag >= ende)) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Eine Übernachtung liegt außerhalb der Veranstaltung.' })
  }
  if (!anreise && !abreise) return
  if (type !== 'CREW') {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'An- und Abreise wählt nur die Crew.' })
  }
  if ([anreise, abreise].some((tag) => tag && (tag < von || tag > ende))) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'An- oder Abreise liegt außerhalb der Veranstaltung.' })
  }
  if (anreise && abreise && abreise < anreise) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Die Abreise liegt vor der Anreise.' })
  }
  if (uebernachtungsTage.some((tag) => (anreise && tag < anreise) || (abreise && tag >= abreise))) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Eine Übernachtung liegt außerhalb von An- und Abreise.' })
  }
}

/** Alle Mahlzeiten und Übernachtungen der Veranstaltung ohne den Aufbau. Das gilt, solange niemand etwas abwählt. */
export async function volleTeilnahme(veranstaltungId: string) {
  const { beginn, ende, mahlzeiten } = await ladeZeitraum(veranstaltungId, 'GLIEDERUNG')
  return {
    mahlzeiten: { connect: mahlzeiten.map(({ id }) => ({ id })) },
    uebernachtungsTage: naechteVon(beginn, ende),
  }
}
