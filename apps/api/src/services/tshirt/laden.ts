import prisma from '../../prisma.js'
import { gruppenname, nachGruppe } from '../../util/gruppe.js'
import type { Mengen } from './rechnen.js'

const mengenAus = (posten: readonly { groesseId: string; menge: number }[]): Mengen =>
  Object.fromEntries(posten.map(({ groesseId, menge }) => [groesseId, menge]))

/** Größen, Bestellungen der bestätigten Personen je Gruppe und alle Buchungen. Ohne Angebot `null`. */
export async function ladeTshirts(veranstaltungId: string) {
  const [angebot, ausschreibungen] = await Promise.all([
    prisma.tshirtAngebot.findUnique({
      where: { veranstaltungId },
      include: {
        groessen: { orderBy: [{ position: 'asc' }, { id: 'asc' }] },
        buchungen: {
          orderBy: [{ datum: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
          include: { posten: true, createdBy: { select: { person: { select: { firstname: true, lastname: true } } } } },
        },
      },
    }),
    prisma.unterveranstaltung.findMany({
      where: { veranstaltungId },
      select: {
        id: true,
        type: true,
        gliederung: { select: { name: true } },
        Anmeldung: {
          where: { status: 'BESTAETIGT', tshirtBestellt: true },
          select: { tshirtGroesseId: true },
        },
      },
    }),
  ])
  if (angebot === null) return null

  const { groessen, buchungen, ...rest } = angebot
  const gruppen = ausschreibungen
    .map(({ id, type, gliederung, Anmeldung }) => {
      const mengen: Mengen = {}
      for (const { tshirtGroesseId } of Anmeldung) {
        if (tshirtGroesseId !== null) mengen[tshirtGroesseId] = (mengen[tshirtGroesseId] ?? 0) + 1
      }
      const ohneGroesse = Anmeldung.filter(({ tshirtGroesseId }) => tshirtGroesseId === null).length
      return { id, type, name: gruppenname({ type, gliederung }), mengen, ohneGroesse }
    })
    .filter(
      ({ id, mengen, ohneGroesse }) =>
        ohneGroesse > 0 ||
        Object.keys(mengen).length > 0 ||
        buchungen.some(({ unterveranstaltungId }) => unterveranstaltungId === id)
    )
    // Die Crew packt zuletzt, anders als in den übrigen Listen
    .sort((a, b) => Number(a.type === 'CREW') - Number(b.type === 'CREW') || nachGruppe(a, b))

  const benutzt = new Set([
    ...gruppen.flatMap(({ mengen }) => Object.keys(mengen)),
    ...buchungen.flatMap(({ posten }) => posten.map(({ groesseId }) => groesseId)),
  ])
  return {
    angebot: rest,
    /** Abgewählte Größen bleiben stehen, solange jemand sie bestellt oder bekommen hat */
    groessen: groessen
      .filter(({ id, aktiv }) => aktiv || benutzt.has(id))
      .map(({ id, name, kinder, reserve }) => ({ id, name, kinder, reserve })),
    gruppen,
    buchungen: buchungen.map(({ posten, unterveranstaltungId, createdBy, ...buchung }) => ({
      id: buchung.id,
      art: buchung.art,
      datum: buchung.datum,
      createdAt: buchung.createdAt,
      druckerei: buchung.druckerei,
      geliefertAm: buchung.geliefertAm,
      betrag: buchung.betrag,
      gruppeId: unterveranstaltungId,
      mengen: mengenAus(posten),
      von: createdBy && `${createdBy.person.firstname} ${createdBy.person.lastname}`,
    })),
  }
}
