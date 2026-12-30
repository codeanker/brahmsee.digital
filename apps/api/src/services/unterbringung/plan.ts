import prisma from '../../prisma.js'
import { gruppenname, nachGeschlecht, nachGruppe } from '../../util/gruppe.js'

/** Alle Unterkünfte mit Räumen und Belegung, dazu die Gruppen mit ihren bestätigten Personen */
export async function ladePlan(veranstaltungId: string) {
  const [unterkuenfte, ausschreibungen] = await Promise.all([
    prisma.unterkunft.findMany({
      where: { veranstaltungId },
      orderBy: [{ position: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        name: true,
        zusatz: true,
        raeume: {
          orderBy: [{ position: 'asc' }, { id: 'asc' }],
          select: {
            id: true,
            name: true,
            art: true,
            plaetze: true,
            reserviertFuer: true,
            bemerkung: true,
            zeltbestand: {
              select: { id: true, zelttyp: { select: { name: true } }, gliederung: { select: { name: true } } },
            },
            belegungen: {
              orderBy: { id: 'asc' },
              select: { unterveranstaltungId: true, weiblich: true, maennlich: true, divers: true },
            },
          },
        },
      },
    }),
    prisma.unterveranstaltung.findMany({
      where: { veranstaltungId },
      select: {
        id: true,
        type: true,
        gliederung: { select: { name: true } },
        Anmeldung: { where: { status: 'BESTAETIGT' }, select: { person: { select: { gender: true } } } },
      },
    }),
  ])

  return {
    unterkuenfte: unterkuenfte.map(({ raeume, ...unterkunft }) => ({
      ...unterkunft,
      raeume: raeume.map(({ zeltbestand, ...raum }) => ({
        ...raum,
        zelt: zeltbestand && {
          bestandId: zeltbestand.id,
          typ: zeltbestand.zelttyp.name,
          gehoert: zeltbestand.gliederung?.name ?? 'Landesverband',
        },
      })),
    })),
    gruppen: ausschreibungen
      .map(({ id, type, gliederung, Anmeldung }) => ({
        id,
        type,
        name: gruppenname({ type, gliederung }),
        ...nachGeschlecht(Anmeldung.map(({ person }) => person.gender)),
      }))
      .sort(nachGruppe),
  }
}
