import { Role, type Prisma } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { sichtbareAngaben, verdeckeAngaben } from '../../util/angaben.js'
import { hatRechtFuer } from '../../util/zugriff.js'
import { getFileUrl } from '../file/helpers/getFileUrl.js'
import { ladeAnspruch } from '../abrechnung/laden.js'
import { ladeAngebot } from '../tshirt/angebot.js'
import { ladeEssenszeiten, ladeUnterkunft } from './aufenthalt.js'
import { getScope, scopeSchema } from './scope.js'

/**
 * Eine Anmeldung mit allen Angaben, dazu die vorige und nächste aus demselben Ausschnitt.
 */
export const anmeldungDetailProcedure = defineProtectedQueryProcedure({
  key: 'detail',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN, Role.USER],
  inputSchema: z.strictObject({
    anmeldungId: z.string().uuid(),
    scope: scopeSchema,
  }),
  async handler({ ctx, input }) {
    const scope = getScope(ctx, input.scope)
    const anmeldung = await prisma.anmeldung.findFirst({
      where: { AND: [{ id: input.anmeldungId }, scope] },
      select: {
        id: true,
        status: true,
        createdAt: true,
        comment: true,
        anreise: true,
        abreise: true,
        ankunft: true,
        unterkunftWunsch: true,
        crewAufgabe: { select: { name: true } },
        tshirtBestellt: true,
        tshirtGroesse: { select: { id: true, name: true } },
        accountId: true,
        uebernachtungsTage: true,
        mahlzeiten: { select: { id: true } },
        schlafraum: { select: { id: true, name: true, unterkunft: { select: { name: true } } } },
        customFieldValues: { select: { value: true, field: true } },
        person: {
          select: {
            id: true,
            firstname: true,
            lastname: true,
            birthday: true,
            gender: true,
            email: true,
            telefon: true,
            gliederung: { select: { id: true, name: true, edv: true } },
            essgewohnheit: true,
            nahrungsmittelIntoleranzen: true,
            weitereIntoleranzen: true,
            notfallkontakte: true,
            address: true,
            photoId: true,
          },
        },
        unterveranstaltung: {
          select: {
            id: true,
            type: true,
            beschreibung: true,
            teilnahmegebuehr: true,
            gliederung: { select: { id: true, name: true } },
            landingSettings: {
              select: {
                heroImages: { select: { file: true }, orderBy: [{ position: 'asc' }, { id: 'asc' }], take: 1 },
              },
            },
            veranstaltung: {
              select: {
                id: true,
                name: true,
                fotoAbfragen: true,
                beginn: true,
                ende: true,
                aufbauBeginn: true,
                meldeschluss: true,
                ort: { select: { name: true } },
                mahlzeiten: { select: { id: true, type: true, date: true, nurCrew: true }, orderBy: { date: 'asc' } },
              },
            },
          },
        },
      },
    })
    if (anmeldung === null) {
      throw new TRPCError({ code: 'NOT_FOUND' })
    }

    // Reihenfolge wie in der Liste: die neueste zuerst, bei gleicher Zeit nach ID
    const { id, createdAt } = anmeldung
    const neighbour = (where: Prisma.AnmeldungWhereInput, created: 'asc' | 'desc', idOrder: 'asc' | 'desc') =>
      prisma.anmeldung.findFirst({
        where: { AND: [scope, where] },
        orderBy: [{ createdAt: created }, { id: idOrder }],
        select: { id: true },
      })
    const [vorige, naechste] = await Promise.all([
      neighbour({ OR: [{ createdAt: { gt: createdAt } }, { createdAt, id: { lt: id } }] }, 'asc', 'desc'),
      neighbour({ OR: [{ createdAt: { lt: createdAt } }, { createdAt, id: { gt: id } }] }, 'desc', 'asc'),
    ])

    const { accountId, person, schlafraum, ...rest } = anmeldung
    const { landingSettings, ...unterveranstaltung } = anmeldung.unterveranstaltung
    const ziel = { veranstaltungId: unterveranstaltung.veranstaltung.id, gliederungId: unterveranstaltung.gliederung.id }
    const sichtbar = sichtbareAngaben(ctx, { accountId, ...ziel })
    const darfSehen = (recht: 'unterbringung' | 'verpflegung') => hatRechtFuer(ctx, `${recht}.ansehen`, ziel)
    // Den Aufbau und seine Mahlzeiten gibt es nur für die Crew
    if (unterveranstaltung.type !== 'CREW') {
      const { veranstaltung } = unterveranstaltung
      veranstaltung.aufbauBeginn = null
      veranstaltung.mahlzeiten = veranstaltung.mahlzeiten.filter(({ nurCrew }) => !nurCrew)
    }
    const verwaltet = hatRechtFuer(ctx, 'anmeldungen.ansehen', ziel)
    const bild = landingSettings?.heroImages[0]?.file

    return {
      ...rest,
      person: verdeckeAngaben(person, sichtbar),
      unterveranstaltung,
      /** Erstes Bild der Marketingseite */
      bildUrl: bild ? await getFileUrl(bild) : null,
      /** Größen zur Auswahl und Preis des T-Shirts */
      tshirtAngebot: await ladeAngebot(ziel.veranstaltungId, unterveranstaltung.type),
      vorigeId: vorige?.id ?? null,
      naechsteId: naechste?.id ?? null,
      sichtbar,
      /** Schlafplatz und Essenszeiten, soweit die Rolle sie zeigt */
      unterkunft: darfSehen('unterbringung') ? await ladeUnterkunft(unterveranstaltung.id, schlafraum) : null,
      essen: darfSehen('verpflegung') ? await ladeEssenszeiten(unterveranstaltung.id) : null,
      /** Der Account sieht die Anmeldung mit seiner Rolle, dazu Verlauf und Notizen */
      verwaltet,
      /** Beitrag, Storno und der Lauf, in dem die Person steht */
      abrechnung: verwaltet ? await ladeAnspruch(anmeldung.id) : null,
      darf: {
        bearbeiten: hatRechtFuer(ctx, 'anmeldungen.bearbeiten', ziel),
        entscheiden: hatRechtFuer(ctx, 'anmeldungen.entscheiden', ziel),
        abmelden: hatRechtFuer(ctx, 'anmeldungen.abmelden', ziel),
        /** Datum und Betrag einer Abmeldung legt die Veranstaltung fest */
        stornoAendern: hatRechtFuer(ctx, 'anmeldungen.abmelden', { veranstaltungId: ziel.veranstaltungId }),
        /** Den Schlafplatz vergibt nur, wer die ganze Veranstaltung unterbringt */
        unterbringen: hatRechtFuer(ctx, 'unterbringung.bearbeiten', { veranstaltungId: ziel.veranstaltungId }),
      },
    }
  },
})
