import type { Prisma } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import { randomUUID } from 'node:crypto'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { accessiblePersonWhere } from '../../util/accessScope.js'
import logActivity from '../../util/activity.js'
import { requireVeranstaltung } from '../../util/zugriff.js'
import { requireVerpflegungOfVeranstaltung } from '../anmeldung/verpflegung.js'
import { tagSchema } from '../veranstaltung/veranstaltung.schema.js'
import { mahlzeitenNachWechsel, vorbelegteMahlzeiten, type Aufenthalt } from './aufenthalt.js'
import { requireAufgabe, requireCrewAnmeldung } from './requireCrew.js'

const recht = 'crew.bearbeiten'
const naechteSchema = z.array(tagSchema).max(60)

const ladeMahlzeiten = (veranstaltungId: string) =>
  prisma.mahlzeit.findMany({ where: { veranstaltungId }, select: { id: true, type: true, date: true } })

/** Bricht ab, wenn die Crew den Raum nicht belegt oder er nicht so viele Betten hat */
async function requireBett(unterveranstaltungId: string, raumId: string, bett: number | null | undefined) {
  const raum = await prisma.schlafraum.findFirst({
    where: { id: raumId, belegungen: { some: { unterveranstaltungId } } },
    select: { plaetze: true },
  })
  if (raum === null) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Dieses Zimmer ist nicht für die Crew vorgesehen.' })
  }
  if (bett && bett > raum.plaetze) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'So viele Betten hat das Zimmer nicht.' })
  }
}

/**
 * Ändert Zeitraum, Mahlzeiten, Aufgabe und Bett einer Person. Ohne Angabe der Mahlzeiten richten sie sich nach dem
 * neuen Zeitraum, einzelne Änderungen bleiben dabei erhalten.
 */
export const crewPatchProcedure = defineProtectedMutateProcedure({
  key: 'patch',
  recht,
  inputSchema: z.strictObject({
    anmeldungId: z.string().uuid(),
    data: z
      .strictObject({
        zeitraum: z.strictObject({ anreise: tagSchema, abreise: tagSchema, naechte: naechteSchema }),
        mahlzeitIds: z.array(z.string().uuid()).max(200),
        aufgabeId: z.string().uuid().nullable(),
        raumId: z.string().uuid().nullable(),
        /** Ohne Nummer sucht die Planung ein freies Bett */
        bett: z.number().int().min(1).max(200).nullable(),
      })
      .partial(),
  }),
  async handler({ ctx, input: { anmeldungId, data } }) {
    const vorher = await requireCrewAnmeldung(ctx, recht, anmeldungId)
    const { veranstaltungId, unterveranstaltungId } = vorher
    const { zeitraum, aufgabeId, raumId = vorher.schlafraumId, bett } = data

    await requireVerpflegungOfVeranstaltung(
      { veranstaltungId, type: 'CREW' },
      { mahlzeitenIds: data.mahlzeitIds, ...zeitraum, uebernachtungsTage: zeitraum?.naechte }
    )
    if (aufgabeId) await requireAufgabe(veranstaltungId, aufgabeId)
    if (raumId !== null && (data.raumId !== undefined || bett !== undefined)) {
      await requireBett(unterveranstaltungId, raumId, bett)
    }

    const mahlzeitIds =
      data.mahlzeitIds ??
      (zeitraum &&
        mahlzeitenNachWechsel(await ladeMahlzeiten(veranstaltungId), {
          vorher: { anreise: vorher.anreise, abreise: vorher.abreise, naechte: vorher.uebernachtungsTage },
          nachher: zeitraum,
          gewaehlt: vorher.mahlzeiten.map(({ id }) => id),
        }))
    const wechseltRaum = raumId !== vorher.schlafraumId

    await prisma.anmeldung.update({
      where: { id: anmeldungId },
      data: {
        ...(zeitraum && {
          anreise: zeitraum.anreise,
          abreise: zeitraum.abreise,
          uebernachtungsTage: zeitraum.naechte,
        }),
        mahlzeiten: mahlzeitIds && { set: mahlzeitIds.map((id) => ({ id })) },
        crewAufgabeId: aufgabeId,
        schlafraumId: raumId,
        bett: raumId === null ? null : (bett ?? (bett === null || wechseltRaum ? null : undefined)),
      },
    })
    await logActivity({
      type: 'UPDATE',
      description: 'Planung der Crew geändert',
      subjectType: 'anmeldung',
      subjectId: anmeldungId,
      causerId: ctx.accountId,
    })
  },
})

/** Setzt oder entfernt ein einzelnes Häkchen in der Tabelle der Mahlzeiten */
export const crewMahlzeitProcedure = defineProtectedMutateProcedure({
  key: 'mahlzeit',
  recht,
  inputSchema: z.strictObject({ anmeldungId: z.string().uuid(), mahlzeitId: z.string().uuid(), isst: z.boolean() }),
  async handler({ ctx, input: { anmeldungId, mahlzeitId, isst } }) {
    const { veranstaltungId } = await requireCrewAnmeldung(ctx, recht, anmeldungId)
    await requireVerpflegungOfVeranstaltung({ veranstaltungId, type: 'CREW' }, { mahlzeitenIds: [mahlzeitId] })
    const mahlzeiten: Prisma.MahlzeitUpdateManyWithoutAnmeldungNestedInput = isst
      ? { connect: { id: mahlzeitId } }
      : { disconnect: { id: mahlzeitId } }
    await prisma.anmeldung.update({ where: { id: anmeldungId }, data: { mahlzeiten } })
  },
})

/** Nimmt eine vorhandene Person in die Crew auf. Die Anmeldung ist sofort bestätigt, eine E-Mail geht nicht raus. */
export const crewPersonCreateProcedure = defineProtectedMutateProcedure({
  key: 'personCreate',
  recht,
  inputSchema: z.strictObject({
    veranstaltungId: z.string().uuid(),
    ausschreibungId: z.string().uuid(),
    personId: z.string().uuid(),
    zeitraum: z.strictObject({ anreise: tagSchema, abreise: tagSchema, naechte: naechteSchema }),
    aufgabeId: z.string().uuid().nullable(),
  }),
  async handler({ ctx, input: { veranstaltungId, ausschreibungId, personId, zeitraum, aufgabeId } }) {
    requireVeranstaltung(ctx, recht, veranstaltungId)
    const [person, ausschreibung, vorhanden] = await Promise.all([
      prisma.person.findFirst({
        where: { AND: [{ id: personId }, accessiblePersonWhere(ctx, 'ansehen')] },
        select: { firstname: true, account: { select: { id: true } } },
      }),
      prisma.unterveranstaltung.count({ where: { id: ausschreibungId, veranstaltungId, type: 'CREW' } }),
      prisma.anmeldung.count({
        where: { personId, status: { in: ['OFFEN', 'BESTAETIGT'] }, unterveranstaltung: { veranstaltungId } },
      }),
    ])
    if (person === null || ausschreibung === 0) throw new TRPCError({ code: 'NOT_FOUND' })
    if (vorhanden > 0) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: `${person.firstname} ist schon angemeldet.` })
    }
    await requireVerpflegungOfVeranstaltung(
      { veranstaltungId, type: 'CREW' },
      { ...zeitraum, uebernachtungsTage: zeitraum.naechte }
    )
    if (aufgabeId) await requireAufgabe(veranstaltungId, aufgabeId)

    const aufenthalt: Aufenthalt = zeitraum
    const { id } = await prisma.anmeldung.create({
      data: {
        personId,
        unterveranstaltungId: ausschreibungId,
        status: 'BESTAETIGT',
        accountId: person.account?.id,
        accessToken: randomUUID(),
        anreise: zeitraum.anreise,
        abreise: zeitraum.abreise,
        uebernachtungsTage: zeitraum.naechte,
        mahlzeiten: {
          connect: vorbelegteMahlzeiten(await ladeMahlzeiten(veranstaltungId), aufenthalt).map((mahlzeitId) => ({
            id: mahlzeitId,
          })),
        },
        crewAufgabeId: aufgabeId,
      },
      select: { id: true },
    })
    await logActivity({
      type: 'CREATE',
      description: 'Zur Crew hinzugefügt',
      subjectType: 'anmeldung',
      subjectId: id,
      causerId: ctx.accountId,
    })
    return { id }
  },
})

/** Speichert die Aufgaben in ihrer Reihenfolge. Fehlt eine, wird sie gelöscht und ihre Personen haben keine mehr. */
export const crewAufgabenProcedure = defineProtectedMutateProcedure({
  key: 'aufgaben',
  recht,
  inputSchema: z.strictObject({
    veranstaltungId: z.string().uuid(),
    aufgaben: z
      .array(
        z.strictObject({
          id: z.string().uuid().optional(),
          name: z.string().trim().min(1).max(50),
          beschreibung: z.string().trim().max(200),
        })
      )
      .max(50)
      .refine((liste) => new Set(liste.map(({ name }) => name.toLowerCase())).size === liste.length, {
        message: 'Jede Aufgabe braucht einen eigenen Namen.',
      }),
  }),
  async handler({ ctx, input: { veranstaltungId, aufgaben } }) {
    requireVeranstaltung(ctx, recht, veranstaltungId)
    const ids = aufgaben.flatMap(({ id }) => id ?? [])
    if ((await prisma.crewAufgabe.count({ where: { id: { in: ids }, veranstaltungId } })) !== ids.length) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Eine Aufgabe gibt es nicht mehr.' })
    }
    await prisma.$transaction(async (tx) => {
      await tx.crewAufgabe.deleteMany({ where: { veranstaltungId, id: { notIn: ids } } })
      for (const [position, { id, name, beschreibung }] of aufgaben.entries()) {
        const data = { name, beschreibung: beschreibung || null, position }
        if (id) await tx.crewAufgabe.update({ where: { id }, data })
        else await tx.crewAufgabe.create({ data: { ...data, veranstaltungId } })
      }
    })
  },
})
