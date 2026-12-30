import prisma from '../../prisma.js'
import { getFileUrl } from '../file/helpers/getFileUrl.js'

/** Festgeschriebene Beiträge, Storno und T-Shirts aus den Abrechnungsläufen */
export async function ladeAbgerechnet(veranstaltungId: string) {
  const { _sum } = await prisma.laufposition.aggregate({
    where: { lauf: { veranstaltungId, stand: 'FESTGESCHRIEBEN' } },
    _sum: { beitrag: true, storno: true, tshirt: true },
  })
  return { beitraege: (_sum.beitrag ?? 0) + (_sum.storno ?? 0), tshirts: _sum.tshirt ?? 0 }
}

/** Bereiche mit Posten, Kalkulation, Plan und dem, was gebucht ist */
export async function ladeBereiche(veranstaltungId: string) {
  const [bereiche, summen, abgerechnet] = await Promise.all([
    prisma.finanzbereich.findMany({
      where: { veranstaltungId },
      orderBy: [{ position: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        name: true,
        posten: {
          orderBy: [{ position: 'asc' }, { id: 'asc' }],
          select: {
            id: true,
            name: true,
            zweck: true,
            kalkAusgaben: true,
            kalkEinnahmen: true,
            planAusgaben: true,
            planEinnahmen: true,
            schlafplatz: { select: { id: true } },
          },
        },
      },
    }),
    prisma.finanzbuchung.groupBy({
      by: ['postenId', 'richtung'],
      where: { veranstaltungId, stand: 'GEBUCHT' },
      _sum: { betrag: true },
      _count: true,
    }),
    ladeAbgerechnet(veranstaltungId),
  ])
  const gebucht = (postenId: string, richtung: 'AUSGABE' | 'EINNAHME') =>
    summen.find((summe) => summe.postenId === postenId && summe.richtung === richtung)?._sum.betrag ?? 0
  return bereiche.map(({ posten, ...bereich }) => ({
    ...bereich,
    posten: posten.map(({ schlafplatz, ...eintrag }) => ({
      ...eintrag,
      /** Gehört zu einer Zeile der Schlafplätze in der Kalkulation */
      ausSchlafplatz: schlafplatz !== null,
      istAusgaben: gebucht(eintrag.id, 'AUSGABE'),
      istEinnahmen:
        gebucht(eintrag.id, 'EINNAHME') +
        (eintrag.zweck === 'TEILNAHMEBEITRAEGE' ? abgerechnet.beitraege : 0) +
        (eintrag.zweck === 'TSHIRTS' ? abgerechnet.tshirts : 0),
      buchungen: summen.filter(({ postenId }) => postenId === eintrag.id).reduce((n, { _count }) => n + _count, 0),
    })),
  }))
}

type Datei = Parameters<typeof getFileUrl>[0]

/** Adresse und Art einer Datei für die Anzeige. Ein abgebrochener Upload hat keine Adresse. */
export async function dateiAnsicht(datei: Datei) {
  return {
    url: datei.provider === 'LOCAL' && !datei.uploaded ? null : await getFileUrl(datei),
    pdf: datei.mimetype === 'application/pdf',
    name: datei.filename,
    groesse: datei.size,
  }
}

export const personName = (person: { firstname: string; lastname: string }) => `${person.firstname} ${person.lastname}`

export const accountName = { select: { person: { select: { firstname: true, lastname: true } } } } as const
