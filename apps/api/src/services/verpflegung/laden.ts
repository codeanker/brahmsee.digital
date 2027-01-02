import { dayjs } from '@codeanker/helpers'
import { MahlzeitType } from '@prisma/client'

import prisma from '../../prisma.js'
import { managedUnterveranstaltungWhere } from '../../util/accessScope.js'
import { sichtbareAngaben } from '../../util/angaben.js'
import { gruppenname, nachGruppe } from '../../util/gruppe.js'
import { hatRechtFuer, type Actor } from '../../util/zugriff.js'
import { schichtAm, zaehle, zaehleWeitere } from './zaehlen.js'

const reihenfolge = Object.values(MahlzeitType)

/**
 * Mengen je Gliederung und Mahlzeit, dazu Essensorte und Schichten. Gezählt werden bestätigte Personen der
 * Ausschreibungen, deren Verpflegung der Account sehen darf.
 */
export async function ladeVerpflegung(actor: Actor, veranstaltungId: string) {
  const { mahlzeiten, essensorte, essensschichten, essensplanungWarnen, fotoAbfragen, unterveranstaltungen, ...veranstaltung } =
    await prisma.veranstaltung.findUniqueOrThrow({
      where: { id: veranstaltungId },
      select: {
        name: true,
        beginn: true,
        ende: true,
        ort: { select: { name: true } },
        essensplanungWarnen: true,
        fotoAbfragen: true,
        mahlzeiten: { select: { id: true, type: true, date: true } },
        essensorte: {
          orderBy: [{ position: 'asc' }, { id: 'asc' }],
          select: { id: true, name: true, plaetze: true, verantwortlich: true },
        },
        essensschichten: {
          orderBy: [{ von: 'asc' }, { id: 'asc' }],
          select: { id: true, type: true, von: true, bis: true },
        },
        unterveranstaltungen: {
          where: managedUnterveranstaltungWhere(actor, 'verpflegung.ansehen'),
          select: {
            id: true,
            type: true,
            essensortId: true,
            gliederung: { select: { id: true, name: true } },
            essenszuordnungen: { select: { type: true, datum: true, schichtId: true } },
            Anmeldung: {
              where: { status: 'BESTAETIGT' },
              orderBy: [{ person: { lastname: 'asc' } }, { id: 'asc' }],
              select: {
                id: true,
                comment: true,
                mahlzeiten: { select: { id: true } },
                person: {
                  select: {
                    id: true,
                    photoId: true,
                    firstname: true,
                    lastname: true,
                    birthday: true,
                    essgewohnheit: true,
                    nahrungsmittelIntoleranzen: true,
                    weitereIntoleranzen: true,
                  },
                },
              },
            },
          },
        },
      },
    })
  const { beginn } = veranstaltung
  mahlzeiten.sort(
    (a, b) => a.date.getTime() - b.date.getTime() || reihenfolge.indexOf(a.type) - reihenfolge.indexOf(b.type)
  )

  const esser = unterveranstaltungen.flatMap(({ id, Anmeldung }) =>
    Anmeldung.map(({ mahlzeiten, person }) => ({ ...person, gruppeId: id, isst: new Set(mahlzeiten.map(({ id }) => id)) }))
  )

  const gruppen = unterveranstaltungen
    .map(({ id, type, essensortId, gliederung, essenszuordnungen }) => {
      const personen = esser.filter(({ gruppeId }) => gruppeId === id)
      return {
        id,
        type,
        name: gruppenname({ type, gliederung }),
        essensortId,
        gesamt: zaehle(personen, beginn),
        /** Schicht für alle Tage */
        schichten: Object.fromEntries(reihenfolge.map((art) => [art, schichtAm(essenszuordnungen, art, null)])) as Record<
          MahlzeitType,
          string | null
        >,
        jeMahlzeit: Object.fromEntries(
          mahlzeiten.map((mahlzeit) => [
            mahlzeit.id,
            {
              ...zaehle(personen.filter(({ isst }) => isst.has(mahlzeit.id)), beginn),
              schichtId: schichtAm(essenszuordnungen, mahlzeit.type, mahlzeit.date),
            },
          ])
        ),
      }
    })
    .sort(nachGruppe)

  // Namen sieht nur, wer die Gesundheitsangaben dieser Gliederung ansehen darf
  const mitNamen = unterveranstaltungen.filter(
    ({ gliederung }) => sichtbareAngaben(actor, { veranstaltungId, gliederungId: gliederung.id }).gesundheit
  )
  const betroffene = mitNamen
    .flatMap(({ id: gruppeId, type, gliederung, essensortId, Anmeldung }) => {
      const mitBemerkung = hatRechtFuer(actor, 'anmeldungen.ansehen', { veranstaltungId, gliederungId: gliederung.id })
      return Anmeldung.flatMap(({ id, comment, mahlzeiten, person }) => {
        const arten = person.nahrungsmittelIntoleranzen
        const weitere = person.weitereIntoleranzen.map((text) => text.trim()).filter((text) => text !== '')
        if (arten.length === 0 && weitere.length === 0) return []
        const { firstname, lastname, birthday } = person
        return [
          {
            id,
            personId: person.id,
            photoId: fotoAbfragen ? person.photoId : null,
            firstname,
            lastname,
            name: `${firstname} ${lastname}`,
            /** Am ersten Tag der Veranstaltung */
            alter: birthday && dayjs(beginn).diff(birthday, 'year'),
            gruppeId,
            gruppe: gruppenname({ type, gliederung }),
            essensortId,
            essgewohnheit: person.essgewohnheit ?? ('OMNIVOR' as const),
            arten,
            weitere,
            /** Bemerkung der Anmeldung. Leer, wenn der Account die Anmeldung nicht öffnen darf. */
            hinweis: (mitBemerkung && comment) || '',
            mahlzeitIds: mahlzeiten.map((m) => m.id),
          },
        ]
      })
    })
    .sort((a, b) => a.lastname.localeCompare(b.lastname, 'de') || a.firstname.localeCompare(b.firstname, 'de'))

  return {
    veranstaltung,
    warnen: essensplanungWarnen,
    mahlzeiten,
    orte: essensorte,
    schichten: essensschichten,
    gruppen,
    weitere: {
      gesamt: zaehleWeitere(esser),
      jeMahlzeit: Object.fromEntries(
        mahlzeiten.map(({ id }) => [id, zaehleWeitere(esser.filter(({ isst }) => isst.has(id)))])
      ),
    },
    /** Leer und `false`, wenn die Rolle die Gesundheitsangaben nicht zeigt */
    namenSichtbar: mitNamen.length > 0 || unterveranstaltungen.length === 0,
    betroffene,
  }
}
