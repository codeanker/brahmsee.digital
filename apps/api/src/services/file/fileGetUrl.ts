import type { Prisma } from '@prisma/client'
import z from 'zod'

import type { Context } from '../../context.js'
import prisma from '../../prisma.js'
import { definePublicQueryProcedure } from '../../types/defineProcedure.js'
import { accessiblePersonWhere } from '../../util/accessScope.js'
import { getFileUrl } from './helpers/getFileUrl.js'

/**
 * Dokumente und Bilder einer Ausschreibung sind öffentlich. Fotos von Personen bekommt nur, wer die Person sehen darf
 * oder den Zugangscode ihrer Anmeldung hat.
 */
function getAccessWhere(ctx: Context, accessToken: string | undefined): Prisma.FileWhereInput {
  const where: Prisma.FileWhereInput[] = [
    { UnterveranstaltungDocument: { isNot: null } },
    { UnterveranstaltungLandingImages: { some: {} } },
  ]

  if (accessToken !== undefined) {
    where.push({ Persons: { some: { anmeldungen: { some: { accessToken } } } } })
  }

  if (ctx.authenticated) {
    where.push(
      { Persons: { some: accessiblePersonWhere(ctx, 'ansehen') } },
      // selbst hochgeladen und noch keiner Person zugeordnet
      { uploadedById: ctx.accountId, Persons: { none: {} } }
    )
  }

  return { OR: where }
}

export const fileGetUrlActionProcedure = definePublicQueryProcedure({
  key: 'fileGetUrl',
  inputSchema: z.strictObject({
    id: z.string().uuid().nullable(),
    personId: z.string().uuid().optional(),
    /** Zugangscode einer Anmeldung, wenn das Foto ohne Login gezeigt wird */
    accessToken: z.string().uuid().optional(),
  }),
  async handler({ ctx, input }) {
    if (input.id === null) {
      return null
    }

    const file = await prisma.file.findFirst({
      where: {
        id: input.id,
        Persons: input.personId === undefined ? undefined : { some: { id: input.personId } },
        AND: getAccessWhere(ctx, input.accessToken),
      },
    })

    if (file === null) {
      return null
    }

    return await getFileUrl(file)
  },
})
