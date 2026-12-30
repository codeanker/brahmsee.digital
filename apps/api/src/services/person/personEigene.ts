import { Role } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import { deleteMeiliPerson, updateMeiliPerson } from '../../meilisearch/person.js'
import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure, defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import logActivity from '../../util/activity.js'

import { personSchema } from './schema/person.schema.js'

/** Die eigene Person, die im Profil angelegten und alle, die über das Konto angemeldet wurden */
export const personEigeneListProcedure = defineProtectedQueryProcedure({
  key: 'eigeneList',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN, Role.USER],
  inputSchema: z.void(),
  async handler({ ctx: { accountId } }) {
    const personen = await prisma.person.findMany({
      where: {
        OR: [{ account: { id: accountId } }, { verwaltetVonId: accountId }, { anmeldungen: { some: { accountId } } }],
      },
      orderBy: [{ birthday: 'desc' }, { id: 'asc' }],
      select: {
        id: true,
        firstname: true,
        lastname: true,
        birthday: true,
        photoId: true,
        essgewohnheit: true,
        nahrungsmittelIntoleranzen: true,
        weitereIntoleranzen: true,
        verwaltetVonId: true,
        account: { select: { id: true } },
        _count: { select: { anmeldungen: true } },
      },
    })
    return personen
      .map(({ account, verwaltetVonId, _count, ...person }) => ({
        ...person,
        istSelbst: account?.id === accountId,
        /** Mit einer Anmeldung bleibt die Person der Gliederung erhalten */
        loeschbar: verwaltetVonId === accountId && account === null && _count.anmeldungen === 0,
      }))
      .sort((a, b) => Number(a.istSelbst) - Number(b.istSelbst))
  },
})

export const personEigeneCreateProcedure = defineProtectedMutateProcedure({
  key: 'eigeneCreate',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN, Role.USER],
  inputSchema: personSchema
    .pick({ firstname: true, lastname: true, birthday: true, gender: true })
    .extend({ firstname: z.string().trim().min(1), lastname: z.string().trim().min(1) }),
  async handler({ ctx, input }) {
    const { email, person: selbst } = await prisma.account.findUniqueOrThrow({
      where: { id: ctx.accountId },
      select: { email: true, person: { select: { telefon: true, gliederungId: true, addressId: true } } },
    })
    // Kontakt, Adresse und Gliederung sind bei Familien meist gleich und lassen sich im Profil ändern
    const person = await prisma.person.create({
      data: { ...input, ...selbst, email, verwaltetVonId: ctx.accountId },
      select: {
        id: true,
        firstname: true,
        lastname: true,
        birthday: true,
        email: true,
        gliederung: { select: { id: true, name: true } },
      },
    })
    await updateMeiliPerson(person)
    await logActivity({
      type: 'CREATE',
      description: 'Person im Profil angelegt',
      subjectType: 'person',
      subjectId: person.id,
      causerId: ctx.accountId,
    })
    return { id: person.id }
  },
})

export const personEigeneRemoveProcedure = defineProtectedMutateProcedure({
  key: 'eigeneRemove',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN, Role.USER],
  inputSchema: z.strictObject({ id: z.string().uuid() }),
  async handler({ ctx, input: { id } }) {
    const { count } = await prisma.person.deleteMany({
      where: { id, verwaltetVonId: ctx.accountId, account: { is: null }, anmeldungen: { none: {} } },
    })
    if (count === 0) {
      throw new TRPCError({ code: 'NOT_FOUND' })
    }
    await deleteMeiliPerson(id)
    await logActivity({
      type: 'DELETE',
      description: 'Person im Profil gelöscht',
      subjectType: 'person',
      subjectId: id,
      causerId: ctx.accountId,
    })
  },
})
