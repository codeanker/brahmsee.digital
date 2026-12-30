import type { MahlzeitType, Prisma } from '@prisma/client'

import { vorbelegteMahlzeiten } from '../crew/aufenthalt.js'

const tag = 24 * 60 * 60 * 1000
const key = ({ type, date }: { type: MahlzeitType; date: Date }) => `${type} ${date.toISOString().slice(0, 10)}`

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

/** Alle Mahlzeiten ab dem Aufbau. Die zusätzlichen beim Aufbau gibt es nur für die Crew. */
export function getMahlzeitenMitAufbau(
  { beginn, ende, aufbauBeginn }: { beginn: Date; ende: Date; aufbauBeginn?: Date | null },
  typen: MahlzeitType[]
) {
  const fuerAlle = new Set(getMahlzeiten(beginn, ende, typen).map(key))
  return getMahlzeiten(aufbauBeginn ?? beginn, ende, typen).map((mahlzeit) => ({
    ...mahlzeit,
    nurCrew: !fuerAlle.has(key(mahlzeit)),
  }))
}

/**
 * Gleicht die Mahlzeiten an Zeitraum und Auswahl an. Vorhandene bleiben samt den Angaben der Teilnehmenden
 * stehen. Bei neuen essen alle mit, die nicht storniert oder abgelehnt sind, von der Crew nur, wer dann da ist.
 */
export async function syncMahlzeiten(
  tx: Prisma.TransactionClient,
  veranstaltung: { id: string; beginn: Date; ende: Date; aufbauBeginn: Date | null },
  typen: MahlzeitType[]
) {
  const soll = new Map(getMahlzeitenMitAufbau(veranstaltung, typen).map((m) => [key(m), m]))
  const vorhanden = await tx.mahlzeit.findMany({ where: { veranstaltungId: veranstaltung.id } })
  await tx.mahlzeit.deleteMany({
    where: { id: { in: vorhanden.filter((m) => !soll.has(key(m))).map(({ id }) => id) } },
  })

  const gewechselt = vorhanden.flatMap(({ id, nurCrew, ...m }) => {
    const neu = soll.get(key(m))
    return neu && neu.nurCrew !== nurCrew ? [{ id, nurCrew: neu.nurCrew }] : []
  })
  for (const mahlzeit of vorhanden) soll.delete(key(mahlzeit))
  if (soll.size === 0 && gewechselt.length === 0) return

  const anmeldungen = await tx.anmeldung.findMany({
    where: {
      unterveranstaltung: { veranstaltungId: veranstaltung.id },
      status: { in: ['OFFEN', 'BESTAETIGT'] },
    },
    select: {
      id: true,
      anreise: true,
      abreise: true,
      uebernachtungsTage: true,
      unterveranstaltung: { select: { type: true } },
    },
  })
  const crew = anmeldungen.filter(({ unterveranstaltung }) => unterveranstaltung.type === 'CREW')
  const gliederungen = anmeldungen
    .filter(({ unterveranstaltung }) => unterveranstaltung.type !== 'CREW')
    .map(({ id }) => ({ id }))

  // Zum Aufbau gehören die Gliederungen nicht, zur Veranstaltung schon
  for (const { id, nurCrew } of gewechselt) {
    await tx.mahlzeit.update({
      where: { id },
      data: { nurCrew, anmeldung: nurCrew ? { disconnect: gliederungen } : { connect: gliederungen } },
    })
  }
  for (const mahlzeit of soll.values()) {
    const { id } = await tx.mahlzeit.create({ data: { ...mahlzeit, veranstaltungId: veranstaltung.id } })
    const isst = crew
      .filter(({ uebernachtungsTage, ...rest }) =>
        vorbelegteMahlzeiten([{ ...mahlzeit, id }], { ...rest, naechte: uebernachtungsTage }).includes(id)
      )
      .map((anmeldung) => ({ id: anmeldung.id }))
    await tx.mahlzeit.update({
      where: { id },
      data: { anmeldung: { connect: mahlzeit.nurCrew ? isst : [...isst, ...gliederungen] } },
    })
  }
}
