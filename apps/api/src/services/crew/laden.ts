import { MahlzeitType } from '@prisma/client'

import prisma from '../../prisma.js'
import { naechteVon } from './aufenthalt.js'

const reihenfolge = Object.values(MahlzeitType)
const nachPosition = [{ position: 'asc' as const }, { id: 'asc' as const }]

/** Alles, was die Planung der Crew braucht: Zeitraum, Mahlzeiten, Aufgaben, Zimmer und die bestätigten Personen */
export async function ladeCrew(veranstaltungId: string) {
  const { fotoAbfragen, beginn, ende, aufbauBeginn, mahlzeiten, crewAufgaben, unterkuenfte, unterveranstaltungen } =
    await prisma.veranstaltung.findUniqueOrThrow({
      where: { id: veranstaltungId },
      select: {
        fotoAbfragen: true,
        beginn: true,
        ende: true,
        aufbauBeginn: true,
        mahlzeiten: { select: { id: true, type: true, date: true } },
        crewAufgaben: { orderBy: nachPosition, select: { id: true, name: true, beschreibung: true } },
        unterkuenfte: {
          where: { raeume: { some: { belegungen: { some: { unterveranstaltung: { type: 'CREW' } } } } } },
          orderBy: nachPosition,
          select: {
            id: true,
            name: true,
            zusatz: true,
            raeume: {
              where: { belegungen: { some: { unterveranstaltung: { type: 'CREW' } } } },
              orderBy: nachPosition,
              select: {
                id: true,
                name: true,
                plaetze: true,
                belegungen: {
                  select: {
                    weiblich: true,
                    maennlich: true,
                    divers: true,
                    unterveranstaltung: { select: { id: true, type: true } },
                  },
                },
              },
            },
          },
        },
        unterveranstaltungen: {
          where: { type: 'CREW' },
          orderBy: { id: 'asc' },
          select: {
            id: true,
            gliederung: { select: { name: true } },
            Anmeldung: {
              where: { status: 'BESTAETIGT' },
              orderBy: [{ person: { firstname: 'asc' } }, { person: { lastname: 'asc' } }, { id: 'asc' }],
              select: {
                id: true,
                createdAt: true,
                anreise: true,
                abreise: true,
                ankunft: true,
                unterkunftWunsch: true,
                uebernachtungsTage: true,
                mahlzeiten: { select: { id: true } },
                crewAufgabeId: true,
                schlafraumId: true,
                bett: true,
                tshirtBestellt: true,
                tshirtGroesse: { select: { name: true } },
                customFieldValues: { where: { field: { crewSpalte: true } }, select: { fieldId: true, value: true } },
                person: {
                  select: {
                    id: true,
                    firstname: true,
                    lastname: true,
                    photoId: true,
                    email: true,
                    account: {
                      select: {
                        id: true,
                        rollen: { where: { veranstaltungId }, select: { id: true, rolle: { select: { id: true, name: true } } } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    })
  mahlzeiten.sort(
    (a, b) => a.date.getTime() - b.date.getTime() || reihenfolge.indexOf(a.type) - reihenfolge.indexOf(b.type)
  )

  return {
    fotoAbfragen,
    beginn,
    ende,
    /** Der erste Tag, an dem jemand aus der Crew da sein kann */
    abTag: aufbauBeginn ?? beginn,
    naechte: naechteVon(aufbauBeginn ?? beginn, ende),
    mahlzeiten,
    aufgaben: crewAufgaben,
    haeuser: unterkuenfte.map(({ raeume, ...haus }) => ({
      ...haus,
      raeume: raeume.map(({ belegungen, plaetze, ...raum }) => {
        // Teilt sich die Crew einen Raum, sind die Plätze der anderen nicht für sie da
        const andere = belegungen.filter(({ unterveranstaltung }) => unterveranstaltung.type !== 'CREW')
        return {
          ...raum,
          betten: Math.max(0, plaetze - andere.reduce((n, b) => n + b.weiblich + b.maennlich + b.divers, 0)),
          ausschreibungIds: belegungen.map(({ unterveranstaltung }) => unterveranstaltung.id),
        }
      }),
    })),
    ausschreibungen: unterveranstaltungen.map(({ id, gliederung }) => ({ id, name: gliederung.name })),
    personen: unterveranstaltungen.flatMap(({ id: ausschreibungId, Anmeldung }) =>
      Anmeldung.map(({ uebernachtungsTage, mahlzeiten, customFieldValues, crewAufgabeId, schlafraumId, person, ...anmeldung }) => ({
        ...anmeldung,
        person: fotoAbfragen ? person : { ...person, photoId: null },
        ausschreibungId,
        naechte: uebernachtungsTage,
        mahlzeitIds: mahlzeiten.map(({ id }) => id),
        aufgabeId: crewAufgabeId,
        raumId: schlafraumId,
        angaben: Object.fromEntries(customFieldValues.map(({ fieldId, value }) => [fieldId, value])),
      }))
    ),
  }
}

/** Felder, die bei den Angaben der Crew eine eigene Spalte haben */
export function ladeCrewFelder(veranstaltungId: string) {
  return prisma.customField.findMany({
    where: {
      crewSpalte: true,
      OR: [{ veranstaltungId }, { unterveranstaltung: { veranstaltungId, type: 'CREW' } }],
    },
    orderBy: [{ order: { sort: 'asc', nulls: 'last' } }, { id: 'asc' }],
    select: { id: true, name: true, type: true, options: true },
  })
}
