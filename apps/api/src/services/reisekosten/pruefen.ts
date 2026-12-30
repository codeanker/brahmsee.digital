import type { Prisma } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import { formatCent } from '@codeanker/helpers'

import config from '../../config.js'
import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure, defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import logActivity from '../../util/activity.js'
import { hatRechtFuer, heute, requireVeranstaltung, type Actor } from '../../util/zugriff.js'
import { vorOrt } from '../crew/aufenthalt.js'
import { bucheGegen, requirePosten } from '../finanzen/buchen.js'
import { accountName, personName } from '../finanzen/laden.js'
import { meldeErstattung } from '../finanzen/mail.js'
import { centSchema } from '../finanzen/plan.js'
import { fahrtInclude, leseOrte, streckenname, zeigeFahrt } from './laden.js'
import { gleicheAb } from './regeln.js'

const recht = 'finanzen.freigeben'
const veranstaltungId = z.string().uuid()
const id = z.string().uuid()

/** Entwürfe gehören der Person, bis sie einreicht */
const eingereicht = { stand: { not: 'ENTWURF' } } satisfies Prisma.ReisekostenabrechnungWhereInput

/** Alle eingereichten Abrechnungen, dazu was sie zusammen kosten */
export const reisekostenListProcedure = defineProtectedQueryProcedure({
  key: 'list',
  recht: 'finanzen.ansehen',
  inputSchema: z.strictObject({ veranstaltungId }),
  async handler({ ctx, input: { veranstaltungId } }) {
    requireVeranstaltung(ctx, 'finanzen.ansehen', veranstaltungId)
    const [abrechnungen, posten] = await Promise.all([
      prisma.reisekostenabrechnung.findMany({
        where: { ...eingereicht, freigabe: { anmeldung: { unterveranstaltung: { veranstaltungId } } } },
        orderBy: [{ eingereichtAm: 'desc' }, { id: 'desc' }],
        include: {
          fahrten: { orderBy: { position: 'asc' } },
          buchung: { select: { auszahlungId: true } },
          freigabe: {
            select: {
              transportiert: true,
              anmeldung: { select: { person: { select: { id: true, firstname: true, lastname: true, photoId: true } } } },
            },
          },
        },
      }),
      prisma.finanzposten.findUnique({
        where: { veranstaltungId_zweck: { veranstaltungId, zweck: 'REISEKOSTEN' } },
        select: { planAusgaben: true },
      }),
    ])
    return {
      veranstaltungId,
      geplant: posten?.planAusgaben ?? 0,
      abrechnungen: abrechnungen.map(({ fahrten, buchung, freigabe, ...abrechnung }) => {
        const [erste] = fahrten
        const zurueck = !!erste?.rueckAm && !!erste.hinAm
        const einzeln = fahrten.reduce((n, { hinAm, rueckAm, km }) => n + (km ?? 0) * (Number(!!hinAm) + Number(!!rueckAm)), 0)
        return {
          id: abrechnung.id,
          person: freigabe.anmeldung.person,
          art: abrechnung.art,
          material: abrechnung.material,
          transportiert: freigabe.transportiert,
          strecke: erste ? streckenname(leseOrte(erste.orte), zurueck) : '',
          fahrten: fahrten.length,
          km: abrechnung.art === 'AUTO' ? einzeln : null,
          betrag: abrechnung.betrag,
          eingereichtAm: abrechnung.eingereichtAm,
          stand: buchung?.auszahlungId ? ('ERSTATTET' as const) : abrechnung.stand,
        }
      }),
    }
  },
})

async function requireAbrechnung(ctx: Actor, benoetigt: 'finanzen.ansehen' | 'finanzen.freigeben', abrechnungId: string) {
  const abrechnung = await prisma.reisekostenabrechnung.findFirst({
    where: { id: abrechnungId, ...eingereicht },
    include: {
      fahrten: fahrtInclude,
      geprueftVon: accountName,
      buchung: { include: { posten: { select: { id: true, name: true, planAusgaben: true } } } },
      freigabe: {
        include: {
          von: accountName,
          anmeldung: {
            select: {
              id: true,
              accountId: true,
              anreise: true,
              abreise: true,
              uebernachtungsTage: true,
              crewAufgabe: { select: { name: true } },
              person: {
                select: { id: true, firstname: true, lastname: true, photoId: true, email: true, account: { select: { id: true } } },
              },
              unterveranstaltung: { select: { veranstaltung: { select: { id: true, name: true } } } },
            },
          },
        },
      },
    },
  })
  const veranstaltung = abrechnung?.freigabe.anmeldung.unterveranstaltung.veranstaltung
  if (!abrechnung || !veranstaltung || !hatRechtFuer(ctx, benoetigt, { veranstaltungId: veranstaltung.id })) {
    throw new TRPCError({ code: 'NOT_FOUND' })
  }
  return { ...abrechnung, veranstaltung }
}

export const reisekostenGetProcedure = defineProtectedQueryProcedure({
  key: 'get',
  recht: 'finanzen.ansehen',
  inputSchema: z.strictObject({ id }),
  async handler({ ctx, input }) {
    const { fahrten, freigabe, buchung, veranstaltung, geprueftVon, ...abrechnung } = await requireAbrechnung(ctx, 'finanzen.ansehen', input.id)
    const { person, crewAufgabe, accountId, ...anmeldung } = freigabe.anmeldung
    const andere = await prisma.reisekostenabrechnung.findMany({
      where: {
        id: { not: abrechnung.id },
        art: 'AUTO',
        stand: { in: ['EINGEREICHT', 'FREIGEGEBEN'] },
        freigabe: { id: { not: freigabe.id }, anmeldung: { unterveranstaltung: { veranstaltungId: veranstaltung.id } } },
      },
      select: {
        fahrten: { select: { hinAm: true, rueckAm: true, mitfahrende: true } },
        freigabe: { select: { anmeldung: { select: { person: { select: { firstname: true, lastname: true } } } } } },
      },
    })
    const { _sum } = await prisma.finanzbuchung.aggregate({
      where: { veranstaltungId: veranstaltung.id, stand: 'GEBUCHT', richtung: 'AUSGABE', posten: { zweck: 'REISEKOSTEN' } },
      _sum: { betrag: true },
    })
    return {
      id: abrechnung.id,
      art: abrechnung.art,
      stand: buchung?.auszahlungId ? ('ERSTATTET' as const) : abrechnung.stand,
      material: abrechnung.material,
      betrag: abrechnung.betrag,
      nachricht: abrechnung.nachricht,
      eingereichtAm: abrechnung.eingereichtAm,
      geprueftAm: abrechnung.geprueftAm,
      geprueftVon: geprueftVon && personName(geprueftVon.person),
      veranstaltung,
      person: { id: person.id, firstname: person.firstname, lastname: person.lastname, photoId: person.photoId, aufgabe: crewAufgabe?.name ?? null },
      /** Die eigene Abrechnung sollte jemand anderes prüfen */
      eigene: accountId === ctx.accountId || person.account?.id === ctx.accountId,
      freigebbar: hatRechtFuer(ctx, recht, { veranstaltungId: veranstaltung.id }),
      fahrten: await Promise.all(fahrten.map(zeigeFahrt)),
      buchung: buchung && {
        id: buchung.id,
        hatIban: buchung.iban !== null,
        posten: buchung.posten,
        /** Schon gebuchte Reisekosten ohne diese Abrechnung */
        gebucht: (_sum.betrag ?? 0) - (buchung.stand === 'GEBUCHT' ? buchung.betrag : 0),
      },
      abgleich: gleicheAb({
        art: abrechnung.art,
        person: personName(person),
        freigegebenVon: freigabe.von && personName(freigabe.von.person),
        freigegebenAm: freigabe.createdAt,
        material: abrechnung.material,
        transportiert: freigabe.transportiert,
        vorOrt: vorOrt({ ...anmeldung, naechte: anmeldung.uebernachtungsTage }),
        eingereichtAm: abrechnung.eingereichtAm,
        abgabeBis: freigabe.abgabeBis,
        fahrten: fahrten.map((fahrt) => ({ ...fahrt, hatBeleg: fahrt.beleg !== null })),
        andere: andere.map((eintrag) => ({
          name: personName(eintrag.freigabe.anmeldung.person),
          tage: eintrag.fahrten.flatMap(({ hinAm, rueckAm }) => [hinAm, rueckAm]).filter((tag) => tag !== null),
          mitfahrende: eintrag.fahrten.flatMap(({ mitfahrende }) => mitfahrende ?? []),
        })),
      }),
    }
  },
})

const schonGeprueft = () => new TRPCError({ code: 'CONFLICT', message: 'Diese Abrechnung ist schon geprüft.' })

const notiere = (causerId: string, subjectId: string, description: string) =>
  logActivity({ type: 'UPDATE', description, subjectType: 'anmeldung', subjectId, causerId })

/** Gibt die Erstattung frei. Damit steht sie im Ist und wartet auf die Auszahlung. */
export const reisekostenFreigebenProcedure = defineProtectedMutateProcedure({
  key: 'freigeben',
  recht,
  inputSchema: z.strictObject({
    id,
    postenId: z.string().uuid(),
    /** Betrag laut Beleg, nur bei Bahn und Bus änderbar */
    betrag: centSchema.min(1).optional(),
    nachricht: z.string().trim().max(1000),
  }),
  async handler({ ctx, input: { id, postenId, betrag, nachricht } }) {
    const abrechnung = await requireAbrechnung(ctx, recht, id)
    const { veranstaltung, buchungId, freigabe, buchung } = abrechnung
    if (abrechnung.stand !== 'EINGEREICHT' || !buchungId || !buchung) throw schonGeprueft()
    if (betrag !== undefined && betrag !== abrechnung.betrag && abrechnung.art !== 'BAHN') {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Beim Auto ergibt sich der Betrag aus den Kilometern.' })
    }
    const summe = betrag ?? abrechnung.betrag
    if (summe === 0) throw new TRPCError({ code: 'BAD_REQUEST', message: 'Hier gibt es nichts zu erstatten.' })
    await requirePosten(veranstaltung.id, postenId)
    const geprueft = { geprueftVonId: ctx.accountId, geprueftAm: new Date() }
    await prisma.$transaction(async (tx) => {
      const { count } = await tx.reisekostenabrechnung.updateMany({
        where: { id, stand: 'EINGEREICHT', buchungId },
        data: { stand: 'FREIGEGEBEN', betrag: summe, nachricht: nachricht || null, ...geprueft },
      })
      if (count === 0) throw schonGeprueft()
      await tx.finanzbuchung.update({ where: { id: buchungId }, data: { stand: 'GEBUCHT', betrag: summe, postenId, ...geprueft } })
    })
    await notiere(ctx.accountId, freigabe.anmeldungId, `Reisekosten über ${formatCent(summe)} freigegeben`)
    await meldeErstattung(veranstaltung.id, freigabe.anmeldung.person, {
      stand: 'FREIGEGEBEN',
      betreff: buchung.betreff,
      betrag: summe,
      nachricht,
    })
  },
})

/** Gibt die Abrechnung zum Ändern zurück oder lehnt sie ab. Beides braucht einen Grund. */
export const reisekostenZurueckweisenProcedure = defineProtectedMutateProcedure({
  key: 'zurueckweisen',
  recht,
  inputSchema: z.strictObject({
    id,
    stand: z.enum(['ZURUECKGEGEBEN', 'ABGELEHNT']),
    nachricht: z.string().trim().min(1, 'Schreib dazu, was fehlt.').max(1000),
  }),
  async handler({ ctx, input: { id, stand, nachricht } }) {
    const { veranstaltung, buchungId, buchung, freigabe, betrag, ...abrechnung } = await requireAbrechnung(ctx, recht, id)
    if (buchung?.auszahlungId) throw new TRPCError({ code: 'BAD_REQUEST', message: 'Das Geld ist schon ausgezahlt.' })
    if ((abrechnung.stand !== 'EINGEREICHT' && abrechnung.stand !== 'FREIGEGEBEN') || !buchungId || !buchung) throw schonGeprueft()
    const geprueft = { geprueftVonId: ctx.accountId, geprueftAm: new Date() }
    await prisma.$transaction(async (tx) => {
      const { count } = await tx.reisekostenabrechnung.updateMany({
        where: { id, stand: abrechnung.stand, buchungId },
        data: { stand, nachricht, ...geprueft, ...(stand === 'ZURUECKGEGEBEN' ? { buchungId: null } : {}) },
      })
      if (count === 0) throw schonGeprueft()
      // Was schon im Ist stand, bleibt dort sichtbar und wird aufgehoben
      if (abrechnung.stand === 'FREIGEGEBEN') await bucheGegen(tx, buchungId, { accountId: ctx.accountId, datum: heute() })
      if (stand === 'ZURUECKGEGEBEN') {
        await tx.beleg.updateMany({ where: { buchungId }, data: { buchungId: null } })
        if (abrechnung.stand === 'EINGEREICHT') await tx.finanzbuchung.delete({ where: { id: buchungId } })
      } else if (abrechnung.stand === 'EINGEREICHT') {
        await tx.finanzbuchung.update({ where: { id: buchungId }, data: { stand: 'ABGELEHNT', ablehnungsgrund: nachricht, ...geprueft } })
      }
    })
    await notiere(ctx.accountId, freigabe.anmeldungId, stand === 'ABGELEHNT' ? 'Reisekosten abgelehnt' : 'Reisekosten zurückgegeben')
    await meldeErstattung(veranstaltung.id, freigabe.anmeldung.person, {
      stand,
      betreff: buchung.betreff,
      betrag,
      nachricht,
      link: stand === 'ZURUECKGEGEBEN' ? `${config.clientUrl}/reisekosten/${freigabe.id}` : undefined,
    })
  },
})
