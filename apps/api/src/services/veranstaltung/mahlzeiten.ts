import type { MahlzeitType, Prisma } from '@prisma/client'

const tag = 24 * 60 * 60 * 1000

/**
 * Mahlzeiten eines Zeitraums: am ersten Tag gibt es nur Abendessen, am letzten kein Abendessen mehr. Eine
 * Veranstaltung an einem Tag hat nur ein Mittagessen.
 */
export function getMahlzeiten(beginn: Date, ende: Date, typen: MahlzeitType[]) {
  const letzter = Math.round((ende.getTime() - beginn.getTime()) / tag)
  return Array.from({ length: letzter + 1 }, (_, index) => {
    const amTag: MahlzeitType[] =
      letzter === 0
        ? ['MITTAGESSEN']
        : [
            ...(index > 0 ? (['FRUEHSTUECK', 'MITTAGESSEN'] as const) : []),
            ...(index < letzter ? (['ABENDESSEN'] as const) : []),
          ]
    return amTag
      .filter((type) => typen.includes(type))
      .map((type) => ({ type, date: new Date(beginn.getTime() + index * tag) }))
  }).flat()
}

/**
 * Gleicht die Mahlzeiten an Zeitraum und Auswahl an. Vorhandene bleiben samt den Angaben der Teilnehmenden
 * stehen. Bei neuen essen alle mit, die nicht storniert oder abgelehnt sind.
 */
export async function syncMahlzeiten(
  tx: Prisma.TransactionClient,
  veranstaltung: { id: string; beginn: Date; ende: Date },
  typen: MahlzeitType[]
) {
  const key = ({ type, date }: { type: MahlzeitType; date: Date }) => `${type} ${date.toISOString().slice(0, 10)}`
  const soll = new Map(getMahlzeiten(veranstaltung.beginn, veranstaltung.ende, typen).map((m) => [key(m), m]))
  const vorhanden = await tx.mahlzeit.findMany({ where: { veranstaltungId: veranstaltung.id } })

  await tx.mahlzeit.deleteMany({
    where: { id: { in: vorhanden.filter((m) => !soll.has(key(m))).map(({ id }) => id) } },
  })

  for (const mahlzeit of vorhanden) soll.delete(key(mahlzeit))
  if (soll.size === 0) return
  const anmeldungen = await tx.anmeldung.findMany({
    where: {
      unterveranstaltung: { veranstaltungId: veranstaltung.id },
      status: { in: ['OFFEN', 'BESTAETIGT'] },
    },
    select: { id: true },
  })
  for (const mahlzeit of soll.values()) {
    await tx.mahlzeit.create({
      data: { ...mahlzeit, veranstaltungId: veranstaltung.id, anmeldung: { connect: anmeldungen } },
    })
  }
}
