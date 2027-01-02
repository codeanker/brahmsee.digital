import { Role, type Prisma } from '@prisma/client'
import z from 'zod'

import { dayjs, stornoBetrag, stornoWert, tageVorher } from '@codeanker/helpers'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure, defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { eigenePersonWhere } from '../../util/accessScope.js'
import logActivity from '../../util/activity.js'
import { ladeAngebot } from '../tshirt/angebot.js'
import { requireEigeneLaufende } from './eigeneAnmeldung.js'

const veranstaltungSelect = {
  id: true,
  name: true,
  fotoAbfragen: true,
  beginn: true,
  ende: true,
  meldeschluss: true,
  ort: {
    select: { name: true, address: { select: { street: true, streetNumber: true, zip: true, city: true } } },
  },
  programmPunkte: {
    orderBy: [{ startingAt: 'asc' }, { id: 'asc' }],
    select: { id: true, name: true, description: true, location: true, startingAt: true, endingAt: true },
  },
  stornoBezug: true,
  stornoEinheit: true,
  stornoStufen: { select: { tage: true, wert: true } },
  stornoNachBeginn: true,
} satisfies Prisma.VeranstaltungSelect

/**
 * Alles für Start, Tickets und Programm: die Anmeldungen des Kontos, die nächste Veranstaltung zuerst, und was die
 * Gliederungen der Familie sonst noch anbieten.
 */
export const anmeldungTicketsProcedure = defineProtectedQueryProcedure({
  key: 'tickets',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN, Role.USER],
  inputSchema: z.void(),
  async handler({ ctx: { accountId } }) {
    const anmeldungen = await prisma.anmeldung.findMany({
      where: { accountId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        status: true,
        comment: true,
        anreise: true,
        abreise: true,
        tshirtBestellt: true,
        tshirtGroesse: { select: { id: true, name: true } },
        person: {
          select: {
            id: true,
            firstname: true,
            lastname: true,
            birthday: true,
            photoId: true,
            essgewohnheit: true,
          },
        },
        unterveranstaltung: {
          select: {
            id: true,
            type: true,
            anreise: true,
            rueckreise: true,
            packliste: true,
            kontaktName: true,
            kontaktTelefon: true,
            veroeffentlicht: true,
            teilnahmegebuehr: true,
            meldebeginn: true,
            meldeschluss: true,
            gliederungId: true,
            gliederung: { select: { name: true } },
            landingSettings: { select: { faqEmail: true } },
            documents: {
              orderBy: [{ name: 'asc' }, { id: 'asc' }],
              select: { id: true, name: true, description: true, fileId: true },
            },
            veranstaltung: { select: veranstaltungSelect },
          },
        },
      },
    })

    const angebote = new Map(
      await Promise.all(
        anmeldungen.map(async ({ id, unterveranstaltung: { type, veranstaltung } }) => {
          return [id, await ladeAngebot(veranstaltung.id, type)] as const
        })
      )
    )
    const jetzt = new Date()
    const heute = new Date(dayjs(jetzt).format('YYYY-MM-DD'))
    const tickets = anmeldungen
      .map(({ unterveranstaltung, person, ...anmeldung }) => {
        const { landingSettings, gliederung, meldebeginn, meldeschluss, teilnahmegebuehr, veranstaltung, ...ausschreibung } =
          unterveranstaltung
        const { stornoBezug, stornoEinheit, stornoStufen, stornoNachBeginn, ...rest } = veranstaltung
        const tage = tageVorher(stornoBezug === 'BEGINN' ? veranstaltung.beginn : veranstaltung.meldeschluss, jetzt)
        const wert = stornoWert({ stornoEinheit, stornoStufen, stornoNachBeginn }, tage)
        return {
          ...anmeldung,
          // Ohne Abfrage zeigt das Ticket Initialen
          person: veranstaltung.fotoAbfragen ? person : { ...person, photoId: null },
          tshirtAngebot: angebote.get(anmeldung.id) ?? null,
          ausschreibung: {
            ...ausschreibung,
            gliederung: gliederung.name,
            kontaktEmail: landingSettings?.faqEmail ?? null,
            offen: ausschreibung.veroeffentlicht && meldebeginn <= jetzt && jetzt <= meldeschluss,
          },
          veranstaltung: rest,
          vergangen: veranstaltung.ende < heute,
          /** Was eine Absage heute kostet, in Cent */
          stornoCent: stornoBetrag(teilnahmegebuehr, stornoEinheit, wert),
        }
      })
      .sort(
        (a, b) =>
          Number(a.vergangen) - Number(b.vergangen) ||
          (a.veranstaltung.beginn.getTime() - b.veranstaltung.beginn.getTime()) * (a.vergangen ? -1 : 1)
      )

    const personen = await prisma.person.findMany({
      where: { gliederungId: { not: null }, ...eigenePersonWhere(accountId) },
      select: { gliederungId: true },
    })
    const gliederungIds = new Set([
      ...personen.map(({ gliederungId }) => gliederungId!),
      ...anmeldungen.map((a) => a.unterveranstaltung.gliederungId),
    ])
    const weitere = await prisma.unterveranstaltung.findMany({
      where: {
        type: 'GLIEDERUNG',
        gliederungId: { in: [...gliederungIds] },
        meldeschluss: { gte: jetzt },
        veranstaltung: {
          entwurf: false,
          id: { notIn: anmeldungen.map((a) => a.unterveranstaltung.veranstaltung.id) },
        },
      },
      orderBy: [{ veranstaltung: { beginn: 'asc' } }, { id: 'asc' }],
      select: {
        id: true,
        meldebeginn: true,
        gliederung: { select: { name: true } },
        veranstaltung: { select: { name: true, beginn: true, ende: true } },
      },
    })

    return { tickets, weitere }
  },
})

export const anmeldungBemerkungPatchProcedure = defineProtectedMutateProcedure({
  key: 'bemerkungPatch',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN, Role.USER],
  inputSchema: z.strictObject({ anmeldungId: z.string().uuid(), comment: z.string().trim().max(2000) }),
  async handler({ ctx, input: { anmeldungId, comment } }) {
    await requireEigeneLaufende(ctx, anmeldungId)
    await prisma.anmeldung.update({ where: { id: anmeldungId }, data: { comment: comment || null } })
    await logActivity({
      type: 'UPDATE',
      description: 'Bemerkung geändert',
      subjectType: 'anmeldung',
      subjectId: anmeldungId,
      causerId: ctx.accountId,
    })
  },
})
