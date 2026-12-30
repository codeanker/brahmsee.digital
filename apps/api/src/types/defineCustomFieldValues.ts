import type { CustomField, Prisma } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

const mehrere = z.array(z.string().max(500)).max(100)

/** Mehrere Antworten gibt es nur bei einer Mehrfachauswahl, geprüft wird das mit `requireAntworten` */
export const customFieldValueSchema = z.union([z.string(), z.boolean(), z.undefined(), z.number(), mehrere])

type Antwort = z.infer<typeof customFieldValueSchema>

export function defineCustomFieldValues() {
  return z.array(z.strictObject({ fieldId: z.string().uuid(), value: customFieldValueSchema }))
}

/** Bricht ab, wenn eine Antwort nicht zur Art des Felds passt */
export function requireAntworten(
  felder: Pick<CustomField, 'id' | 'name' | 'type' | 'options'>[],
  antworten: { fieldId: string; value?: Antwort }[]
) {
  for (const { fieldId, value } of antworten) {
    const feld = felder.find(({ id }) => id === fieldId)
    if (feld === undefined || value === undefined || value === '') continue
    const passt = Array.isArray(value)
      ? feld.type === 'BASIC_MULTI_SELECT' && value.every((option) => feld.options.includes(option))
      : feld.type === 'BASIC_DATE'
        ? /^\d{4}-\d{2}-\d{2}$/.test(String(value)) && !Number.isNaN(Date.parse(String(value)))
        : feld.type !== 'BASIC_MULTI_SELECT'
    if (!passt) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: `Die Antwort bei „${feld.name}“ ist nicht möglich.` })
    }
  }
}

const speicherwert = (value: Antwort) => (Array.isArray(value) ? value : value?.toString())

export function customFieldValuesCreateMany(data: { fieldId: string; value?: Antwort }[]) {
  return {
    data: data.map(({ fieldId, value }) => ({ fieldId, value: speicherwert(value) })),
  } satisfies Prisma.CustomFieldValueCreateManyArgs
}
