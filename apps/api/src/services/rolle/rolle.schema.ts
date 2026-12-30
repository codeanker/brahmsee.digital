import { RolleGeltung } from '@prisma/client'
import z from 'zod'

import { bereiche, ordneRechte, waehlbareRechte } from '../../rechte.js'

export const rolleSchema = z.strictObject({
  name: z.string().trim().min(1).max(60),
  beschreibung: z.string().trim().max(200),
  geltung: z.nativeEnum(RolleGeltung),
  rechte: z.array(z.string().refine((recht) => (waehlbareRechte as readonly string[]).includes(recht))),
})

const nurPlattform = bereiche.filter((bereich) => bereich.nurPlattform).map(({ key }) => key)

/** Rechte in fester Reihenfolge, ohne solche, die nur für die gesamte Plattform wirken */
export function rechteFuer({ geltung, rechte }: { geltung: RolleGeltung; rechte: readonly string[] }) {
  return ordneRechte(rechte).filter(
    (recht) => geltung === 'PLATTFORM' || !nurPlattform.some((bereich) => recht.startsWith(`${bereich}.`))
  )
}

/** System Admin und Benutzer sind fest und stehen nicht in der Tabelle der Rollen */
export const SYSTEM_ADMIN = 'System Admin'
