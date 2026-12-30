import { AnmeldungStatus } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import { formatCent, formatDate } from '@codeanker/helpers'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { requireManagedAnmeldung } from '../../util/accessScope.js'
import logActivity from '../../util/activity.js'
import { hatRechtFuer, heute, type Actor } from '../../util/zugriff.js'
import { tagSchema } from '../veranstaltung/veranstaltung.schema.js'
import { abmeldegruende, ERSATZPERSON } from './abmeldung.js'
import { stornieren } from './stornieren.js'

const abmeldungSchema = z.strictObject({
  abgemeldetAm: tagSchema,
  grund: z.enum(abmeldegruende),
  /** Cent, wenn das Storno von der Regel abweicht. `null` rechnet nach Regel. */
  storno: z.number().int().min(0).max(100_000_000).nullable(),
  begruendung: z.string().trim().max(500),
})

/**
 * Prüft Datum und Betrag. Ein eigener Betrag und ein früheres Datum mindern, was die Gliederung zahlt. Beides darf
 * deshalb nur, wer das Recht für die ganze Veranstaltung hat.
 */
async function pruefe(ctx: Actor, anmeldungId: string, { abgemeldetAm, grund, storno, begruendung }: z.output<typeof abmeldungSchema>) {
  const { createdAt, unterveranstaltung } = await prisma.anmeldung.findUniqueOrThrow({
    where: { id: anmeldungId },
    select: {
      createdAt: true,
      unterveranstaltung: {
        select: { veranstaltung: { select: { id: true, stornoErsatzpersonFrei: true, stornoBegruendung: true } } },
      },
    },
  })
  const { id: veranstaltungId, stornoErsatzpersonFrei, stornoBegruendung } = unterveranstaltung.veranstaltung
  const darfAbweichen = hatRechtFuer(ctx, 'anmeldungen.abmelden', { veranstaltungId })
  if (!darfAbweichen && (storno !== null || abgemeldetAm.getTime() !== heute().getTime())) {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Einen anderen Betrag oder Tag trägt die Veranstaltungsleitung ein.' })
  }
  if (abgemeldetAm > heute()) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Das Abmeldedatum liegt in der Zukunft.' })
  }
  if (abgemeldetAm < heute(createdAt)) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: `Die Person ist erst seit ${formatDate(createdAt)} angemeldet.` })
  }
  const ersatz = storno === 0 && stornoErsatzpersonFrei && grund === ERSATZPERSON
  if (storno !== null && begruendung === '' && stornoBegruendung && !ersatz) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Begründe, warum der Betrag abweicht.' })
  }
  return {
    abgemeldetAm,
    abmeldegrund: grund,
    stornoAbweichend: storno,
    ...(storno === null ? {} : { abweichungBegruendung: begruendung || (ersatz ? ERSATZPERSON : null) }),
  }
}

export const anmeldungVerwaltungStornoProcedure = defineProtectedMutateProcedure({
  key: 'verwaltungStorno',
  recht: 'anmeldungen.abmelden',
  inputSchema: z.strictObject({
    anmeldungId: z.string().uuid(),
    /** Nötig, sobald die Anmeldung bestätigt ist. Vorher fällt nichts an. */
    abmeldung: abmeldungSchema.optional(),
  }),
  async handler({ ctx, input: { anmeldungId, abmeldung } }) {
    const { id, status } = await requireManagedAnmeldung(ctx, 'anmeldungen.abmelden', anmeldungId)
    const daten = status === AnmeldungStatus.BESTAETIGT && abmeldung ? await pruefe(ctx, id, abmeldung) : undefined
    if (status !== AnmeldungStatus.STORNIERT) await stornieren(id, ctx.accountId, daten)
    return { success: true }
  },
})

/** Ändert Datum, Grund und Betrag einer Abmeldung. Ist sie schon abgerechnet, steht der Unterschied im nächsten Lauf. */
export const anmeldungAbmeldungPatchProcedure = defineProtectedMutateProcedure({
  key: 'abmeldungPatch',
  recht: 'anmeldungen.abmelden',
  inputSchema: z.strictObject({ anmeldungId: z.string().uuid(), abmeldung: abmeldungSchema }),
  async handler({ ctx, input: { anmeldungId, abmeldung } }) {
    const { id } = await requireManagedAnmeldung(ctx, 'anmeldungen.abmelden', anmeldungId)
    const { unterveranstaltung } = await prisma.anmeldung.findUniqueOrThrow({
      where: { id },
      select: { unterveranstaltung: { select: { veranstaltungId: true } } },
    })
    if (!hatRechtFuer(ctx, 'anmeldungen.abmelden', unterveranstaltung)) {
      throw new TRPCError({ code: 'FORBIDDEN', message: 'Das ändert die Veranstaltungsleitung.' })
    }
    const daten = await pruefe(ctx, id, abmeldung)
    const { count } = await prisma.anmeldung.updateMany({
      where: { id, status: AnmeldungStatus.STORNIERT, abgemeldetAm: { not: null } },
      data: daten,
    })
    if (count === 0) throw new TRPCError({ code: 'BAD_REQUEST', message: 'Für diese Anmeldung fällt kein Storno an.' })
    await logActivity({
      type: 'UPDATE',
      description: `Storno ${abmeldung.storno === null ? 'nach Regel' : `auf ${formatCent(abmeldung.storno)}`} gesetzt`,
      subjectType: 'anmeldung',
      subjectId: id,
      causerId: ctx.accountId,
    })
  },
})
