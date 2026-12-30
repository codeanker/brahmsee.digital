import { AnmeldungStatus, Role, type Prisma } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import { randomUUID } from 'node:crypto'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure, defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { accessiblePersonWhere, managedUnterveranstaltungWhere, type Actor } from '../../util/accessScope.js'
import logActivity from '../../util/activity.js'

const tag = 24 * 60 * 60 * 1000

/** Ausschreibungen laufender und kommender Veranstaltungen, für die die Person noch nicht angemeldet ist */
function moeglicheAusschreibungen(actor: Actor, personId: string): Prisma.UnterveranstaltungWhereInput {
  return {
    AND: [
      managedUnterveranstaltungWhere(actor),
      {
        veranstaltung: {
          entwurf: false,
          ende: { gte: new Date(Date.now() - tag) },
          unterveranstaltungen: {
            none: {
              Anmeldung: { some: { personId, status: { in: [AnmeldungStatus.OFFEN, AnmeldungStatus.BESTAETIGT] } } },
            },
          },
        },
      },
    ],
  }
}

async function requirePerson(actor: Actor, id: string) {
  const person = await prisma.person.findFirst({
    where: { AND: [{ id }, accessiblePersonWhere(actor)] },
    select: {
      id: true,
      account: { select: { id: true } },
      anmeldungen: {
        where: { accountId: { not: null } },
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { accountId: true },
      },
    },
  })
  if (person === null) {
    throw new TRPCError({ code: 'NOT_FOUND' })
  }
  return person
}

export const anmeldungMoeglicheAusschreibungenProcedure = defineProtectedQueryProcedure({
  key: 'moeglicheAusschreibungen',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN],
  inputSchema: z.strictObject({ personId: z.string().uuid() }),
  async handler({ ctx, input: { personId } }) {
    await requirePerson(ctx, personId)
    return prisma.unterveranstaltung.findMany({
      where: moeglicheAusschreibungen(ctx, personId),
      orderBy: [{ veranstaltung: { beginn: 'asc' } }, { gliederung: { name: 'asc' } }],
      select: {
        id: true,
        type: true,
        gliederung: { select: { id: true, name: true } },
        veranstaltung: { select: { id: true, name: true } },
      },
    })
  },
})

/**
 * Meldet eine vorhandene Person an, auch nach Meldeschluss. Die Anmeldung ist danach offen, mit allen Mahlzeiten und
 * Übernachtungen. Eine E-Mail geht erst mit der Entscheidung raus.
 */
export const anmeldungVerwaltungCreateProcedure = defineProtectedMutateProcedure({
  key: 'verwaltungCreate',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN],
  inputSchema: z.strictObject({
    personId: z.string().uuid(),
    unterveranstaltungId: z.string().uuid(),
  }),
  async handler({ ctx, input: { personId, unterveranstaltungId } }) {
    const person = await requirePerson(ctx, personId)
    const ausschreibung = await prisma.unterveranstaltung.findFirst({
      where: { AND: [{ id: unterveranstaltungId }, moeglicheAusschreibungen(ctx, personId)] },
      select: {
        veranstaltung: { select: { id: true, beginn: true, ende: true, mahlzeiten: { select: { id: true } } } },
      },
    })
    if (ausschreibung === null) {
      throw new TRPCError({ code: 'NOT_FOUND' })
    }

    const { id: veranstaltungId, beginn, ende, mahlzeiten } = ausschreibung.veranstaltung
    const naechte = Math.round((ende.getTime() - beginn.getTime()) / tag)
    const anmeldung = await prisma.anmeldung.create({
      data: {
        unterveranstaltungId,
        personId,
        // Ohne eigenes Konto sieht die Anmeldung, wer die Person zuletzt angemeldet hat, z.B. die Eltern
        accountId: person.account?.id ?? person.anmeldungen[0]?.accountId,
        accessToken: randomUUID(),
        mahlzeiten: { connect: mahlzeiten },
        uebernachtungsTage: Array.from({ length: naechte }, (_, i) => new Date(beginn.getTime() + i * tag)),
      },
      select: { id: true },
    })
    await logActivity({
      type: 'CREATE',
      description: 'Von der Verwaltung angemeldet',
      causerId: ctx.accountId,
      subjectType: 'anmeldung',
      subjectId: anmeldung.id,
    })
    return { id: anmeldung.id, veranstaltungId }
  },
})
