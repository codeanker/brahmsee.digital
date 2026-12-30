import { randomUUID } from 'node:crypto'

import type { Rolle } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { heute, type Actor } from '../../util/zugriff.js'
import { zugangNachEntzug } from '../account/helpers/zugang.js'
import { findAccountByEmail } from '../authentication/loginCode.js'
import { requireDarfVergeben, type VergabeZiel } from './darfVergeben.js'
import { benachrichtige, notiere, vergib, type Zeitraum } from './vergib.js'

const tag = z.date().transform((datum) => new Date(datum.toISOString().slice(0, 10)))
const zeitraumSchema = z.strictObject({ von: tag.nullable(), bis: tag.nullable() })

function requireZeitraum({ von, bis }: Zeitraum) {
  if (von !== null && bis !== null && bis < von) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Das Ende liegt vor dem Beginn.' })
  }
  if (bis !== null && bis < heute()) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Das Ende liegt in der Vergangenheit.' })
  }
}

const vergabeRef = z.strictObject({ art: z.enum(['rolle', 'gliederung']), id: z.string() })

/** Legt für eine unbekannte Adresse ein Konto an. Aktiv wird es, sobald die Person ihr Passwort gesetzt hat. */
async function kontoFuer(person: { accountId: string } | { email: string; firstname: string; lastname: string }) {
  if ('email' in person) {
    const vorhanden = await findAccountByEmail(person.email)
    if (vorhanden === null) {
      const { email, firstname, lastname } = person
      return prisma.account.create({
        data: {
          email,
          role: 'USER',
          zugang: 'VERWALTUNG',
          activationToken: randomUUID(),
          person: { create: { firstname, lastname, email, telefon: '' } },
        },
        select: { id: true },
      })
    }
    person = { accountId: vorhanden.id }
  }
  const account = await prisma.account.findUnique({
    where: { id: person.accountId },
    select: { id: true, status: true },
  })
  if (account === null) throw new TRPCError({ code: 'NOT_FOUND', message: 'Diesen Account gibt es nicht.' })
  if (account.status === 'DEAKTIVIERT') {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Der Account ist deaktiviert.' })
  }
  return { id: account.id }
}

/** Lesbare Namen der Ziele. Fehlt eines, gibt es die Veranstaltung oder Gliederung nicht. */
async function benenne(ziele: VergabeZiel[], rolle: Pick<Rolle, 'geltung'>) {
  return Promise.all(
    ziele.map(async (ziel) => {
      if ('gliederungId' in ziel) {
        return (await prisma.gliederung.findUniqueOrThrow({ where: { id: ziel.gliederungId } })).name
      }
      if (ziel.veranstaltungId === null) {
        return rolle.geltung === 'PLATTFORM' ? 'die gesamte Plattform' : 'alle Veranstaltungen'
      }
      return (await prisma.veranstaltung.findUniqueOrThrow({ where: { id: ziel.veranstaltungId } })).name
    })
  )
}

export const vergabeCreateProcedure = defineProtectedMutateProcedure({
  key: 'vergeben',
  recht: 'einstellungen.bearbeiten',
  inputSchema: z.strictObject({
    person: z.union([
      z.strictObject({ accountId: z.string().uuid() }),
      z.strictObject({
        email: z.string().trim().email(),
        firstname: z.string().trim().min(1),
        lastname: z.string().trim().min(1),
      }),
    ]),
    rolleId: z.string().uuid(),
    /** `alle` steht für alle Veranstaltungen, bei Rollen der Plattform für die gesamte Plattform */
    ziele: z.union([
      z.literal('alle'),
      z.strictObject({ veranstaltungIds: z.array(z.string().uuid()).min(1).max(50) }),
      z.strictObject({ gliederungIds: z.array(z.string().uuid()).min(1).max(50) }),
    ]),
    zeitraum: zeitraumSchema,
  }),
  async handler({ ctx, input }) {
    requireZeitraum(input.zeitraum)
    const rolle = await prisma.rolle.findUniqueOrThrow({ where: { id: input.rolleId } })
    const ziele: VergabeZiel[] =
      input.ziele === 'alle'
        ? [{ veranstaltungId: null }]
        : 'gliederungIds' in input.ziele
          ? input.ziele.gliederungIds.map((gliederungId) => ({ gliederungId }))
          : input.ziele.veranstaltungIds.map((veranstaltungId) => ({ veranstaltungId }))
    for (const ziel of ziele) requireDarfVergeben(ctx, rolle, ziel)
    const namen = await benenne(ziele, rolle)

    const { id: accountId } = await kontoFuer(input.person)
    if (accountId === ctx.accountId) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Deine eigenen Rollen ändert jemand anderes.' })
    }
    await requireGliederungsrolleErsetzbar(ctx, accountId, ziele)

    await prisma.$transaction(async (tx) => {
      for (const ziel of ziele) {
        await vergib(tx, { accountId, rolleId: rolle.id, ziel, zeitraum: input.zeitraum, vonAccountId: ctx.accountId })
      }
    })
    const giltFuer = namen.join(', ')
    await notiere('CREATE', `Rolle „${rolle.name}“ vergeben für ${giltFuer}`, accountId, ctx.accountId)
    await benachrichtige(accountId, rolle.name, giltFuer, input.zeitraum)
  },
})

/** In einer Gliederung hat jede Person nur eine Rolle. Wer sie ersetzt, muss auch die bisherige vergeben dürfen. */
async function requireGliederungsrolleErsetzbar(actor: Actor, accountId: string, ziele: VergabeZiel[]) {
  const bisherige = await prisma.gliederungToAccount.findMany({
    where: {
      accountId,
      confirmedByGliederung: true,
      gliederungId: { in: ziele.flatMap((ziel) => ('gliederungId' in ziel ? [ziel.gliederungId] : [])) },
    },
    select: { gliederungId: true, rolle: true },
  })
  for (const { gliederungId, rolle } of bisherige) requireDarfVergeben(actor, rolle, { gliederungId })
}

type Ref = z.infer<typeof vergabeRef>

async function findeVergabe(actor: Actor, { art, id }: Ref) {
  const vergabe =
    art === 'rolle'
      ? await prisma.rollenvergabe.findUnique({
          where: { id },
          select: { accountId: true, rolle: true, veranstaltungId: true, veranstaltung: { select: { name: true } } },
        })
      : await prisma.gliederungToAccount.findUnique({
          where: { id: /^\d{1,9}$/.test(id) ? Number(id) : -1, confirmedByGliederung: true },
          select: { accountId: true, rolle: true, gliederungId: true, gliederung: { select: { name: true } } },
        })
  if (vergabe === null) throw new TRPCError({ code: 'NOT_FOUND' })

  const ziel: VergabeZiel =
    'gliederungId' in vergabe ? { gliederungId: vergabe.gliederungId } : { veranstaltungId: vergabe.veranstaltungId }
  requireDarfVergeben(actor, vergabe.rolle, ziel)
  if (vergabe.accountId === actor.accountId) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Deine eigenen Rollen ändert jemand anderes.' })
  }
  const [giltFuer] = await benenne([ziel], vergabe.rolle)
  return { accountId: vergabe.accountId, rolle: vergabe.rolle, ziel, giltFuer }
}

export const vergabePatchProcedure = defineProtectedMutateProcedure({
  key: 'vergabePatch',
  recht: 'einstellungen.bearbeiten',
  inputSchema: z.strictObject({
    vergabe: vergabeRef,
    rolleId: z.string().uuid(),
    zeitraum: zeitraumSchema,
  }),
  async handler({ ctx, input: { vergabe, rolleId, zeitraum } }) {
    requireZeitraum(zeitraum)
    const { accountId, ziel, giltFuer } = await findeVergabe(ctx, vergabe)
    const rolle = await prisma.rolle.findUniqueOrThrow({ where: { id: rolleId } })
    requireDarfVergeben(ctx, rolle, ziel)

    if (vergabe.art === 'gliederung') {
      await prisma.gliederungToAccount.update({ where: { id: Number(vergabe.id) }, data: { rolleId, ...zeitraum } })
    } else {
      if ('veranstaltungId' in ziel) {
        const doppelt = await prisma.rollenvergabe.count({
          where: { id: { not: vergabe.id }, accountId, rolleId, veranstaltungId: ziel.veranstaltungId },
        })
        if (doppelt > 0) {
          throw new TRPCError({ code: 'BAD_REQUEST', message: 'Diese Rolle hat die Person dort schon.' })
        }
      }
      await prisma.rollenvergabe.update({ where: { id: vergabe.id }, data: { rolleId, ...zeitraum } })
    }
    await notiere('UPDATE', `Rolle „${rolle.name}“ für ${giltFuer} geändert`, accountId, ctx.accountId)
  },
})

export const vergabeRemoveProcedure = defineProtectedMutateProcedure({
  key: 'vergabeRemove',
  recht: 'einstellungen.bearbeiten',
  inputSchema: vergabeRef,
  async handler({ ctx, input }) {
    const { accountId, rolle, giltFuer } = await findeVergabe(ctx, input)
    await prisma.$transaction(async (tx) => {
      if (input.art === 'gliederung') await tx.gliederungToAccount.delete({ where: { id: Number(input.id) } })
      else await tx.rollenvergabe.delete({ where: { id: input.id } })
      await zugangNachEntzug(tx, accountId)
    })
    await notiere('DELETE', `Rolle „${rolle.name}“ für ${giltFuer} entzogen`, accountId, ctx.accountId)
  },
})
