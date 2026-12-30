import { Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { requireManagedUnterveranstaltung, requireOwnNewFiles } from '../../util/accessScope.js'
import { unterveranstaltungUpdateSchema } from './schema/unterveranstaltung.schema.js'
import { crudFiles } from './schema/crudFiles.js'

export const unterveranstaltungGliederungPatchProcedure = defineProtectedMutateProcedure({
  key: 'gliederungPatch',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN],
  inputSchema: z.strictObject({
    id: z.string().uuid(),
    data: unterveranstaltungUpdateSchema.partial().optional(),
  }),
  async handler(options) {
    await requireManagedUnterveranstaltung(options.ctx, options.input.id)

    await requireOwnNewFiles(
      options.ctx.accountId,
      (options.input.data?.addDocuments ?? []).map(({ fileId }) => fileId)
    )

    // Documents create, update, delete
    const documents = crudFiles(
      options.input.data?.addDocuments,
      options.input.data?.updateDocuments,
      options.input.data?.deleteDocumentIds
    )

    if (options.input.data) {
      await prisma.unterveranstaltung.update({
        where: {
          id: options.input.id,
        },
        data: {
          maxTeilnehmende: options.input.data.maxTeilnehmende,
          teilnahmegebuehr: options.input.data.teilnahmegebuehr,
          meldebeginn: options.input.data.meldebeginn,
          meldeschluss: options.input.data.meldeschluss,
          beschreibung: options.input.data.beschreibung,
          bedingungen: options.input.data.bedingungen,
          anreise: options.input.data.anreise,
          rueckreise: options.input.data.rueckreise,
          kontaktName: options.input.data.kontaktName,
          kontaktTelefon: options.input.data.kontaktTelefon,
          veroeffentlicht: options.input.data.veroeffentlicht,
          packliste: options.input.data.packliste,
          documents: documents,
        },
      })
    }
  },
})
