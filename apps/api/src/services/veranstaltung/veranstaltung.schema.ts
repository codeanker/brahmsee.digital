import { MahlzeitType, StornoBezug, StornoEinheit, VeranstaltungArt, type Prisma } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import { gestaltungSchema } from '../unterveranstaltung/gestaltung.js'
import { geltungsbereich, type Actor } from '../../util/zugriff.js'

/** Tag ohne Uhrzeit, so wie ihn die Datenbank speichert */
export const tagSchema = z.date().transform((date) => new Date(date.toISOString().slice(0, 10)))

export const veranstaltungDataSchema = z.strictObject({
  name: z.string().trim().min(1),
  art: z.nativeEnum(VeranstaltungArt).optional(),
  entwurf: z.boolean().optional(),
  /** Ohne Angabe gilt beim Anlegen der Wert der Vorlage */
  fotoAbfragen: z.boolean().optional(),
  /** Vorgabe für alle öffentlichen Seiten, `null` nimmt die nach Art */
  seitenstil: gestaltungSchema.seitenstil.optional(),
  farbwelt: gestaltungSchema.farbwelt.optional(),
  zeichnung: gestaltungSchema.zeichnung.optional(),
  beginn: tagSchema,
  ende: tagSchema,
  /** Erster Tag der Crew vor Ort, `null` ohne eigenen Aufbau */
  aufbauBeginn: tagSchema.nullish(),
  ortId: z.string().uuid(),
  meldebeginn: z.date(),
  meldeschluss: z.date(),
  maxTeilnehmende: z.number().int().min(0),
  /** In Cent */
  teilnahmegebuehr: z.number().int().min(0),
  beschreibung: z.string().optional(),
  datenschutz: z.string().optional(),
  teilnahmeBedingungen: z.string().optional(),
  teilnahmeBedingungenPublic: z.string().optional(),
  zielgruppe: z.string().optional(),
  hostnameId: z.string().uuid().optional(),
})

export const mahlzeitTypenSchema = z.array(z.nativeEnum(MahlzeitType)).max(3)

export const stornoSchema = z
  .strictObject({
    stornoBezug: z.nativeEnum(StornoBezug),
    stornoEinheit: z.nativeEnum(StornoEinheit),
    stornoStufen: z
      .array(z.strictObject({ tage: z.number().int().min(1).max(365), wert: z.number().int().min(0) }))
      .max(20),
    stornoNachBeginn: z.number().int().min(0),
    stornoErsatzpersonFrei: z.boolean(),
    stornoTshirtVoll: z.boolean(),
    stornoBegruendung: z.boolean(),
  })
  .refine(({ stornoStufen }) => new Set(stornoStufen.map(({ tage }) => tage)).size === stornoStufen.length, {
    message: 'Jede Stufe braucht eine andere Anzahl Tage',
  })
  .refine(
    ({ stornoEinheit, stornoStufen, stornoNachBeginn }) =>
      stornoEinheit === 'BETRAG' || [...stornoStufen.map(({ wert }) => wert), stornoNachBeginn].every((w) => w <= 100),
    { message: 'Mehr als 100 Prozent sind nicht möglich' }
  )

export function requireZeitraum(data: {
  beginn: Date
  ende: Date
  aufbauBeginn?: Date | null
  meldebeginn: Date
  meldeschluss: Date
}) {
  if (data.ende < data.beginn) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Das Ende liegt vor dem Beginn.' })
  }
  if (data.aufbauBeginn && data.beginn < data.aufbauBeginn) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Der Aufbau liegt nach dem Beginn.' })
  }
  if (data.meldeschluss < data.meldebeginn) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Der Meldeschluss liegt vor dem Meldebeginn.' })
  }
}

/**
 * Wer eine Gliederung verwaltet, sieht alle Veranstaltungen außer Entwürfen. Eine Rolle in einer Veranstaltung zeigt nur
 * diese, auch als Entwurf.
 */
export function visibleVeranstaltungWhere(actor: Actor): Prisma.VeranstaltungWhereInput {
  const { plattform, veranstaltungIds, gliederungIds } = geltungsbereich(actor, '*')
  if (plattform) return {}
  return { OR: [{ id: { in: veranstaltungIds } }, ...(gliederungIds.length > 0 ? [{ entwurf: false }] : [])] }
}
