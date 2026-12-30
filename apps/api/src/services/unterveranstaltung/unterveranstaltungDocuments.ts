import { Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { requireManagedUnterveranstaltung } from '../../util/accessScope.js'

export const unterveranstaltungDocumentsProcedure = defineProtectedQueryProcedure({
  key: 'documents',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN],
  inputSchema: z.strictObject({
    id: z.string().uuid(),
  }),
  async handler({ ctx, input }) {
    const { id } = await requireManagedUnterveranstaltung(ctx, input.id)

    const documents = await prisma.unterveranstaltungDocument.findMany({
      where: { unterveranstaltungId: id },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        name: true,
        fileId: true,
        file: {
          select: {
            mimetype: true,
            size: true,
            uploadedBy: { select: { person: { select: { firstname: true, lastname: true } } } },
          },
        },
      },
    })

    return documents.map(({ file: { mimetype, size, uploadedBy }, ...document }) => ({
      ...document,
      mimetype,
      size,
      uploadedBy: uploadedBy ? `${uploadedBy.person.firstname} ${uploadedBy.person.lastname}` : null,
    }))
  },
})
