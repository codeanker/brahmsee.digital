import type { Prisma } from '@prisma/client'

import prisma from '../../prisma.js'

/** Veranstaltungen, die im selben Zeitraum stattfinden, ohne diese selbst. Auch ein gemeinsamer Tag zählt. */
export const gleichzeitigWhere = (veranstaltung: { id: string; beginn: Date; ende: Date }) =>
  ({
    id: { not: veranstaltung.id },
    beginn: { lte: veranstaltung.ende },
    ende: { gte: veranstaltung.beginn },
  }) satisfies Prisma.VeranstaltungWhereInput

/** Einsatzbereite Zelte je Bestand, abzüglich derer, die andere Veranstaltungen im selben Zeitraum brauchen */
export async function freieZelte(veranstaltungId: string): Promise<Map<string, number>> {
  const veranstaltung = await prisma.veranstaltung.findUniqueOrThrow({
    where: { id: veranstaltungId },
    select: { id: true, beginn: true, ende: true },
  })
  const bestaende = await prisma.zeltbestand.findMany({
    where: { zustand: 'EINSATZBEREIT' },
    select: {
      id: true,
      anzahl: true,
      einsaetze: { where: { veranstaltung: gleichzeitigWhere(veranstaltung) }, select: { anzahl: true } },
    },
  })
  return new Map(
    bestaende.map(({ id, anzahl, einsaetze }) => [
      id,
      Math.max(0, einsaetze.reduce((rest, einsatz) => rest - einsatz.anzahl, anzahl)),
    ])
  )
}

/** Wie viele Zelte eines Bestands in der Veranstaltung schon auf einem Platz stehen */
export async function belegteZelte(tx: Prisma.TransactionClient, veranstaltungId: string): Promise<Map<string, number>> {
  const zelte = await tx.schlafraum.findMany({
    where: { unterkunft: { veranstaltungId }, zeltbestandId: { not: null } },
    select: { zeltbestandId: true },
  })
  const anzahl = new Map<string, number>()
  for (const { zeltbestandId } of zelte) anzahl.set(zeltbestandId!, (anzahl.get(zeltbestandId!) ?? 0) + 1)
  return anzahl
}
