import { Role } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import prisma from '../../prisma.js'
import { ROLLE_GLIEDERUNG_ADMIN } from '../../rechte.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import logActivity from '../../util/activity.js'
import { rechteFuer, rolleSchema, SYSTEM_ADMIN } from './rolle.schema.js'

async function requireFreierName(name: string, id?: string) {
  const vergeben = await prisma.rolle.count({
    where: { name: { equals: name, mode: 'insensitive' }, id: id === undefined ? undefined : { not: id } },
  })
  if (vergeben > 0 || [SYSTEM_ADMIN, 'Benutzer'].some((fest) => fest.toLowerCase() === name.toLowerCase())) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: `Eine Rolle mit dem Namen „${name}“ gibt es schon.` })
  }
}

export const rolleCreateProcedure = defineProtectedMutateProcedure({
  key: 'create',
  roleIds: [Role.ADMIN],
  inputSchema: rolleSchema.omit({ rechte: true }).extend({
    /** Rolle, deren Rechte die neue übernimmt */
    vorlageId: z.string().uuid().nullable(),
  }),
  async handler({ ctx, input: { vorlageId, ...daten } }) {
    await requireFreierName(daten.name)
    const vorlage = vorlageId === null ? null : await prisma.rolle.findUniqueOrThrow({ where: { id: vorlageId } })

    const rolle = await prisma.rolle.create({
      data: {
        ...daten,
        rechte: rechteFuer({ geltung: daten.geltung, rechte: vorlage?.rechte ?? [] }),
        geaendertAm: new Date(),
        geaendertVonId: ctx.accountId,
      },
      select: { id: true },
    })
    await logActivity({
      type: 'CREATE',
      description: `Rolle „${daten.name}“ angelegt`,
      subjectType: 'rolle',
      subjectId: rolle.id,
      causerId: ctx.accountId,
    })
    return rolle
  },
})

export const rollePatchProcedure = defineProtectedMutateProcedure({
  key: 'patch',
  roleIds: [Role.ADMIN],
  inputSchema: z.strictObject({ id: z.string().uuid(), data: rolleSchema }),
  async handler({ ctx, input: { id, data } }) {
    await requireFreierName(data.name, id)
    const { geltung, _count } = await prisma.rolle.findUniqueOrThrow({
      where: { id },
      select: { geltung: true, _count: { select: { vergaben: true, gliederungen: true } } },
    })
    if (geltung !== data.geltung && (_count.vergaben + _count.gliederungen > 0 || id === ROLLE_GLIEDERUNG_ADMIN)) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'Wofür die Rolle gilt, lässt sich erst ändern, wenn niemand sie mehr hat.',
      })
    }

    await prisma.rolle.update({
      where: { id },
      data: { ...data, rechte: rechteFuer(data), geaendertAm: new Date(), geaendertVonId: ctx.accountId },
      select: { id: true },
    })
    await logActivity({
      type: 'UPDATE',
      description: `Rolle „${data.name}“ geändert`,
      subjectType: 'rolle',
      subjectId: id,
      causerId: ctx.accountId,
    })
  },
})

export const rolleRemoveProcedure = defineProtectedMutateProcedure({
  key: 'remove',
  roleIds: [Role.ADMIN],
  inputSchema: z.strictObject({ id: z.string().uuid() }),
  async handler({ ctx, input: { id } }) {
    if (id === ROLLE_GLIEDERUNG_ADMIN) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Diese Rolle bekommen neue Anfragen, sie bleibt bestehen.' })
    }
    // Eine Vergabe, die gleichzeitig entsteht, hält der Fremdschlüssel auf
    const { count } = await prisma.rolle.deleteMany({ where: { id, vergaben: { none: {} }, gliederungen: { none: {} } } })
    if (count === 0) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Die Rolle lässt sich erst löschen, wenn niemand sie mehr hat.' })
    }
    await logActivity({
      type: 'DELETE',
      description: 'Rolle gelöscht',
      subjectType: 'rolle',
      subjectId: id,
      causerId: ctx.accountId,
    })
  },
})
