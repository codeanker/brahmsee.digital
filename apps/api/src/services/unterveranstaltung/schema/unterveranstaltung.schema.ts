import { z } from 'zod'

export const unterveranstaltungCreateSchema = z.strictObject({
  veranstaltungId: z.string().uuid(),
  maxTeilnehmende: z.number().int(),
  teilnahmegebuehr: z.number({ description: 'In Cent' }).int().min(0),
  meldebeginn: z.date(),
  meldeschluss: z.date(),
  beschreibung: z.string().optional(),
  bedingungen: z.string().optional(),
  anreise: z.string().trim().max(500).optional(),
  rueckreise: z.string().trim().max(500).optional(),
  kontaktName: z.string().trim().max(200).optional(),
  kontaktTelefon: z.string().trim().max(50).optional(),
  veroeffentlicht: z.boolean().optional(),
  packliste: z.array(z.string().trim().min(1).max(200)).max(50).optional(),
})

export const unterveranstaltungUpdateSchema = unterveranstaltungCreateSchema.omit({ veranstaltungId: true }).extend({
  addDocuments: z
    .array(
      z.strictObject({
        name: z.string(),
        fileId: z.string().uuid(),
      })
    )
    .optional(),
  updateDocuments: z.array(z.strictObject({ id: z.string().uuid(), name: z.string() })).optional(),
  deleteDocumentIds: z.array(z.string().uuid()).optional(),
})
