import prisma from '../../prisma.js'
import { heute } from '../../util/zugriff.js'

type Zeitraum = { beginn: Date; ende: Date }

export type Einsatz = Zeitraum & {
  id: string
  name: string
  /** Benötigte Zelte je Zelttyp */
  zelte: Record<string, number>
}

const gleichzeitig = (a: Zeitraum, b: Zeitraum) => a.beginn <= b.ende && a.ende >= b.beginn

/** Wie viele einsatzbereite Zelte je Typ einer Veranstaltung bleiben, wenn die anderen im selben Zeitraum ihre bekommen */
export function mitVerfuegbaren(einsaetze: Einsatz[], bestand: Record<string, number>) {
  return einsaetze.map((einsatz) => {
    const andere = einsaetze.filter((e) => e.id !== einsatz.id && gleichzeitig(e, einsatz))
    return {
      ...einsatz,
      zelte: Object.fromEntries(
        Object.keys(bestand).map((typ) => {
          const vergeben = andere.reduce((summe, { zelte }) => summe + (zelte[typ] ?? 0), 0)
          return [typ, { gebraucht: einsatz.zelte[typ] ?? 0, verfuegbar: Math.max(0, bestand[typ]! - vergeben) }]
        })
      ),
    }
  })
}

/** Paare von Veranstaltungen, die sich überschneiden und zusammen mehr Zelte brauchen, als es gibt */
export function engpaesse(einsaetze: Einsatz[], bestand: Record<string, number>) {
  return einsaetze.flatMap((a, i) =>
    einsaetze.slice(i + 1).flatMap((b) => {
      if (!gleichzeitig(a, b)) return []
      const fehlend = Object.keys(bestand).flatMap((typ) => {
        const beide = (a.zelte[typ] ?? 0) > 0 && (b.zelte[typ] ?? 0) > 0
        const anzahl = (a.zelte[typ] ?? 0) + (b.zelte[typ] ?? 0) - bestand[typ]!
        return beide && anzahl > 0 ? [{ typ, anzahl }] : []
      })
      if (fehlend.length === 0) return []
      return [
        {
          veranstaltungen: [a.name, b.name],
          beginn: a.beginn > b.beginn ? a.beginn : b.beginn,
          ende: a.ende < b.ende ? a.ende : b.ende,
          fehlend,
        },
      ]
    })
  )
}

/** Laufende und künftige Veranstaltungen, die Zelte brauchen */
export async function ladeEinsaetze() {
  const [typen, veranstaltungen] = await Promise.all([
    prisma.zelttyp.findMany({
      where: { bestaende: { some: {} } },
      orderBy: [{ plaetze: 'asc' }, { name: 'asc' }],
      select: {
        id: true,
        name: true,
        plaetze: true,
        bestaende: { where: { zustand: 'EINSATZBEREIT' }, select: { anzahl: true } },
      },
    }),
    prisma.veranstaltung.findMany({
      where: { ende: { gte: heute() }, zelteinsaetze: { some: {} } },
      orderBy: { beginn: 'asc' },
      select: {
        id: true,
        name: true,
        beginn: true,
        ende: true,
        zelteinsaetze: { select: { anzahl: true, zeltbestand: { select: { zelttypId: true } } } },
      },
    }),
  ])
  const bestand = Object.fromEntries(
    typen.map(({ id, bestaende }) => [id, bestaende.reduce((summe, { anzahl }) => summe + anzahl, 0)])
  )
  const einsaetze = veranstaltungen.map(({ zelteinsaetze, ...veranstaltung }): Einsatz => {
    const zelte: Record<string, number> = {}
    for (const { anzahl, zeltbestand } of zelteinsaetze) {
      zelte[zeltbestand.zelttypId] = (zelte[zeltbestand.zelttypId] ?? 0) + anzahl
    }
    return { ...veranstaltung, zelte }
  })
  const namen = new Map(typen.map(({ id, name }) => [id, name]))
  return {
    typen: typen.map(({ id, name, plaetze }) => ({ id, name, plaetze })),
    einsaetze: mitVerfuegbaren(einsaetze, bestand).map((einsatz) => {
      const gebraucht = typen.map(({ id, plaetze }) => ({ plaetze, anzahl: einsatz.zelte[id]!.gebraucht }))
      return {
        ...einsatz,
        anzahl: gebraucht.reduce((summe, { anzahl }) => summe + anzahl, 0),
        plaetze: gebraucht.reduce((summe, { anzahl, plaetze }) => summe + anzahl * plaetze, 0),
      }
    }),
    engpaesse: engpaesse(einsaetze, bestand).map(({ fehlend, ...rest }) => ({
      ...rest,
      fehlend: fehlend.map(({ typ, anzahl }) => ({ typ: namen.get(typ) ?? '', anzahl })),
    })),
  }
}
