import { MahlzeitType } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { requireVeranstaltung, type Actor } from '../../util/zugriff.js'

const recht = 'verpflegung.bearbeiten'
const uhrzeit = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Bitte eine Uhrzeit wie 18:00 angeben.')

async function requireGruppe(actor: Actor, unterveranstaltungId: string) {
  const gruppe = await prisma.unterveranstaltung.findUnique({
    where: { id: unterveranstaltungId },
    select: { veranstaltungId: true },
  })
  if (gruppe === null) throw new TRPCError({ code: 'NOT_FOUND' })
  requireVeranstaltung(actor, recht, gruppe.veranstaltungId)
  return gruppe
}

/** Speichert Essensorte und Schichten. Was in der Liste fehlt, wird samt der Zuordnungen gelöscht. */
export const orteUndSchichtenProcedure = defineProtectedMutateProcedure({
  key: 'orteUndSchichten',
  recht,
  inputSchema: z.strictObject({
    veranstaltungId: z.string().uuid(),
    warnen: z.boolean(),
    orte: z
      .array(
        z.strictObject({
          id: z.string().uuid().optional(),
          name: z.string().trim().min(1).max(100),
          plaetze: z.number().int().min(1).max(5000),
          verantwortlich: z.string().trim().max(100).nullable(),
        })
      )
      .max(20),
    schichten: z
      .array(
        z
          .strictObject({
            id: z.string().uuid().optional(),
            type: z.nativeEnum(MahlzeitType),
            von: uhrzeit,
            bis: uhrzeit,
          })
          .refine(({ von, bis }) => von < bis, { message: 'Eine Schicht muss nach ihrem Beginn enden.' })
      )
      .max(30),
  }),
  async handler({ ctx, input: { veranstaltungId, warnen, orte, schichten } }) {
    requireVeranstaltung(ctx, recht, veranstaltungId)
    const ids = (liste: { id?: string }[]) => liste.flatMap(({ id }) => (id === undefined ? [] : [id]))
    const eigene = { veranstaltungId }

    await prisma.$transaction(async (tx) => {
      await tx.veranstaltung.update({ where: { id: veranstaltungId }, data: { essensplanungWarnen: warnen } })
      await tx.essensort.deleteMany({ where: { ...eigene, id: { notIn: ids(orte) } } })
      await tx.essensschicht.deleteMany({ where: { ...eigene, id: { notIn: ids(schichten) } } })
      for (const [position, { id, ...ort }] of orte.entries()) {
        const data = { ...ort, verantwortlich: ort.verantwortlich || null, position }
        if (id === undefined) await tx.essensort.create({ data: { ...data, ...eigene } })
        // Mit der Veranstaltung in der Bedingung lässt sich kein fremder Ort ändern
        else await tx.essensort.update({ where: { id, ...eigene }, data })
      }
      for (const { id, type, von, bis } of schichten) {
        if (id === undefined) await tx.essensschicht.create({ data: { type, von, bis, ...eigene } })
        else await tx.essensschicht.update({ where: { id, type, ...eigene }, data: { von, bis } })
      }
    })
  },
})

/** Legt fest, an welchem Essensort eine Gliederung isst */
export const essensortSetzenProcedure = defineProtectedMutateProcedure({
  key: 'essensortSetzen',
  recht,
  inputSchema: z.strictObject({ gruppeId: z.string().uuid(), essensortId: z.string().uuid().nullable() }),
  async handler({ ctx, input: { gruppeId, essensortId } }) {
    const { veranstaltungId } = await requireGruppe(ctx, gruppeId)
    if (essensortId !== null && (await prisma.essensort.count({ where: { id: essensortId, veranstaltungId } })) === 0) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Diesen Essensort gibt es hier nicht.' })
    }
    await prisma.unterveranstaltung.update({ where: { id: gruppeId }, data: { essensortId } })
  },
})

/**
 * Ordnet eine Gliederung einer Schicht zu. Ohne Datum gilt das für alle Tage, Abweichungen einzelner Tage fallen dann
 * weg. Mit Datum entsteht nur dort eine Abweichung, wo sich der Tag von der Vorgabe unterscheidet.
 */
export const schichtSetzenProcedure = defineProtectedMutateProcedure({
  key: 'schichtSetzen',
  recht,
  inputSchema: z.strictObject({
    gruppeId: z.string().uuid(),
    type: z.nativeEnum(MahlzeitType),
    datum: z
      .date()
      .transform((date) => new Date(date.toISOString().slice(0, 10)))
      .nullable(),
    schichtId: z.string().uuid().nullable(),
  }),
  async handler({ ctx, input: { gruppeId, type, datum, schichtId } }) {
    const { veranstaltungId } = await requireGruppe(ctx, gruppeId)
    if (schichtId !== null && (await prisma.essensschicht.count({ where: { id: schichtId, type, veranstaltungId } })) === 0) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Diese Schicht gibt es hier nicht.' })
    }
    const fuer = { unterveranstaltungId: gruppeId, type }

    await prisma.$transaction(async (tx) => {
      await tx.essenszuordnung.deleteMany({ where: datum === null ? fuer : { ...fuer, datum } })
      const vorgabe = await tx.essenszuordnung.findFirst({ where: { ...fuer, datum: null }, select: { schichtId: true } })
      if (schichtId !== (vorgabe?.schichtId ?? null)) {
        await tx.essenszuordnung.create({ data: { ...fuer, datum, schichtId } })
      }
    })
  },
})
