import z from 'zod'

export const tableSchema = z.string().min(1).max(100)

// Datumswerte kommen als ISO-Text, das Frontend wandelt sie passend zum Filtertyp zurück
const scalar = z.union([z.string().max(200), z.number(), z.boolean()])

export const filtersSchema = z
  .array(z.strictObject({ id: z.string().min(1).max(100), value: z.union([scalar, z.array(scalar).max(100)]) }))
  .max(30)
