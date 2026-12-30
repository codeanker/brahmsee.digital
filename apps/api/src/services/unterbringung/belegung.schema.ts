import z from 'zod'

const zahl = z.number().int().min(0).max(500)

/** Wie viele Personen einer Ausschreibung in einem Raum schlafen */
export const belegungSchema = z.strictObject({
  gruppeId: z.string().uuid(),
  weiblich: zahl,
  maennlich: zahl,
  divers: zahl,
})
