import { Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { accessiblePersonWhere, requireOwnNewFiles } from '../../util/accessScope.js'

import { getPersonCreateData, personSchemaOptional } from './schema/person.schema.js'
import logActivity from '../../util/activity.js'
import { TRPCError } from '@trpc/server'
import { updateMeiliPerson } from '../../meilisearch/person.js'

export const personVerwaltungPatchProcedure = defineProtectedMutateProcedure({
  key: 'patch',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN, Role.USER],
  inputSchema: z.strictObject({
    id: z.string().uuid(),
    data: personSchemaOptional,
  }),
  async handler({ ctx, input }) {
    const accessible = await prisma.person.findFirst({
      where: { AND: [{ id: input.id }, accessiblePersonWhere(ctx)] },
      select: { id: true, photoId: true },
    })
    if (accessible === null) {
      throw new TRPCError({ code: 'NOT_FOUND' })
    }

    if (input.data.photoId && input.data.photoId !== accessible.photoId) {
      await requireOwnNewFiles(ctx.accountId, [input.data.photoId])
    }

    // Wer nur z.B. das Foto ändert, schickt keine Kontakte mit. Dann bleiben die vorhandenen stehen.
    if (input.data.notfallkontaktPersonen !== undefined) {
      await prisma.notfallkontakt.deleteMany({
        where: {
          personId: input.id,
        },
      })
    }
    const person = await prisma.person.update({
      where: {
        id: input.id,
      },
      data: await getPersonCreateData(input.data),
      select: {
        id: true,
        firstname: true,
        lastname: true,
        birthday: true,
        email: true,
        gliederung: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    await updateMeiliPerson({
      id: person.id,
      firstname: person.firstname,
      lastname: person.lastname,
      birthday: person.birthday,
      email: person.email,
      gliederung: person.gliederung,
    })

    await logActivity({
      type: 'UPDATE',
      description: 'Angaben zur Person geändert',
      subjectType: 'person',
      subjectId: person.id,
      causerId: ctx.accountId,
    })

    return person
  },
})
