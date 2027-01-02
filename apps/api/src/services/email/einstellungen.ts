import { MailAnlass, type Prisma } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure, defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { requireOwnNewFiles } from '../../util/accessScope.js'
import logActivity from '../../util/activity.js'
import { mailVorschau } from '../../util/mail.js'
import { hatRechtFuer, requirePlattform, requireVeranstaltung, type Actor } from '../../util/zugriff.js'
import { bildAdresse, ladeAussehen } from './aussehen.js'
import { baueAutomatisch, ladeText } from './automatisch.js'
import { anlaesse, anlassReihenfolge, mailfarben, type MailInhalt, type MailKnoten, type Platzhalter, type Ziel } from './inhalt.js'
import { inhaltSchema, titelbildSchema } from './inhaltSchema.js'
import { nachrichtSchema } from './rundmail.js'
import type { Mailwerte } from './rendern.js'
import { startvorlagen } from './standardtexte.js'
import { baueRundmail } from './versand.js'
import { kontoLinks, ladeMailVeranstaltung, zeitraum, type MailVeranstaltung } from './werte.js'

const recht = 'emails.vorlagen'
const veranstaltungId = z.string().uuid()

const notiere = (ctx: Actor, id: string, description: string) =>
  logActivity({ type: 'UPDATE', description, subjectType: 'veranstaltung', subjectId: id, causerId: ctx.accountId })

// Vorlagen

export const emailVorlagenProcedure = defineProtectedQueryProcedure({
  key: 'vorlagen',
  recht: 'emails.ansehen',
  inputSchema: z.void(),
  async handler({ ctx }) {
    const vorlagen = await prisma.mailvorlage.findMany({ orderBy: [{ position: 'asc' }, { name: 'asc' }] })
    return {
      darfAendern: hatRechtFuer(ctx, recht, {}),
      vorlagen: vorlagen.map((vorlage) => ({ ...vorlage, inhalt: inhaltSchema.parse(vorlage.inhalt) })),
    }
  },
})

/** Vorlagen gelten für alle Veranstaltungen. Ändern darf sie deshalb nur eine Rolle für die gesamte Plattform. */
export const emailVorlageSpeichernProcedure = defineProtectedMutateProcedure({
  key: 'vorlageSpeichern',
  recht,
  inputSchema: z.strictObject({
    id: z.string().uuid().optional(),
    daten: nachrichtSchema.extend({
      name: z.string().trim().min(1, 'Die Vorlage braucht einen Namen.').max(100),
      beschreibung: z.string().trim().max(200),
      programmhinweis: z.boolean(),
    }),
  }),
  async handler({ ctx, input: { id, daten } }) {
    requirePlattform(ctx, recht)
    const data = { ...daten, inhalt: daten.inhalt as unknown as Prisma.InputJsonValue }
    if (id) return prisma.mailvorlage.update({ where: { id }, data, select: { id: true } })
    const { _max } = await prisma.mailvorlage.aggregate({ _max: { position: true } })
    return prisma.mailvorlage.create({ data: { ...data, position: (_max.position ?? 0) + 1 }, select: { id: true } })
  },
})

export const emailVorlageRemoveProcedure = defineProtectedMutateProcedure({
  key: 'vorlageRemove',
  recht,
  inputSchema: z.strictObject({ id: z.string().uuid() }),
  async handler({ ctx, input }) {
    requirePlattform(ctx, recht)
    await prisma.mailvorlage.delete({ where: { id: input.id } })
  },
})

// Automatische E-Mails

export const emailAutomatischeProcedure = defineProtectedQueryProcedure({
  key: 'automatische',
  recht: 'emails.ansehen',
  inputSchema: z.strictObject({ veranstaltungId }),
  async handler({ ctx, input }) {
    requireVeranstaltung(ctx, 'emails.ansehen', input.veranstaltungId)
    const { fotoAbfragen } = await ladeMailVeranstaltung(input.veranstaltungId)
    return {
      darfAendern: hatRechtFuer(ctx, recht, input),
      fotoAbfragen,
      mails: await Promise.all(
        anlassReihenfolge.map(async (anlass) => {
          const text = await ladeText(input.veranstaltungId, anlass)
          return { anlass, ...text, aktiv: text.aktiv && (anlass !== 'FOTO_FEHLT' || fotoAbfragen) }
        })
      ),
    }
  },
})

const eigenerText = z.strictObject({ betreff: z.string().trim().min(1, 'Es fehlt der Betreff.').max(200), inhalt: inhaltSchema })

function* knotenVon(knoten: MailKnoten[]): Generator<MailKnoten> {
  for (const eintrag of knoten) {
    yield eintrag
    yield* knotenVon(eintrag.content ?? [])
  }
}

/** Ein Platzhalter, den es bei diesem Anlass nicht gibt, ließe den ganzen Absatz verschwinden */
function requirePassend(inhalt: MailInhalt, erlaubt: { platzhalter: readonly Platzhalter[]; ziele: readonly Ziel[] }) {
  for (const { type, attrs } of knotenVon(inhalt.content)) {
    const passt =
      type === 'platzhalter'
        ? erlaubt.platzhalter.includes(attrs?.name as Platzhalter)
        : type !== 'schaltflaeche' || erlaubt.ziele.includes(attrs?.ziel as Ziel)
    if (!passt) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Ein Platzhalter oder eine Schaltfläche gibt es bei dieser E-Mail nicht.' })
    }
  }
}

export const emailAutomatischPatchProcedure = defineProtectedMutateProcedure({
  key: 'automatischPatch',
  recht,
  inputSchema: z.strictObject({
    veranstaltungId,
    anlass: z.nativeEnum(MailAnlass),
    aktiv: z.boolean().optional(),
    /** `null` stellt den mitgelieferten Text wieder her */
    text: eigenerText.nullable().optional(),
  }),
  async handler({ ctx, input: { veranstaltungId, anlass, aktiv, text } }) {
    requireVeranstaltung(ctx, recht, veranstaltungId)
    if (aktiv && anlass === 'FOTO_FEHLT' && !(await ladeMailVeranstaltung(veranstaltungId)).fotoAbfragen) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Diese Veranstaltung fragt kein Foto ab.' })
    }
    if (text) requirePassend(text.inhalt, anlaesse[anlass])
    const inhalt = text ? (text.inhalt as unknown as Prisma.InputJsonValue) : undefined
    const bisher = await prisma.automatischeMail.findUnique({ where: { veranstaltungId_anlass: { veranstaltungId, anlass } } })
    const neu = {
      veranstaltungId,
      anlass,
      aktiv: aktiv ?? (await ladeText(veranstaltungId, anlass)).aktiv,
      ...(text === null
        ? {}
        : { betreff: text?.betreff ?? bisher?.betreff, inhalt: inhalt ?? (bisher?.inhalt as Prisma.InputJsonValue | undefined) ?? undefined }),
    }
    await prisma.$transaction([
      prisma.automatischeMail.deleteMany({ where: { veranstaltungId, anlass } }),
      prisma.automatischeMail.create({ data: neu }),
    ])
    const { label } = anlaesse[anlass]
    await notiere(
      ctx,
      veranstaltungId,
      text === undefined ? `E-Mail „${label}“ ${neu.aktiv ? 'eingeschaltet' : 'abgeschaltet'}` : `Text der E-Mail „${label}“ geändert`
    )
  },
})

/** Erfundene Werte, damit in der Vorschau jeder Absatz steht */
function beispielwerte(veranstaltung: MailVeranstaltung): Mailwerte & { grund: string } {
  return {
    texte: {
      vorname: 'Jana',
      kinder: 'Mila',
      kinderVoll: 'Mila Petersen',
      gliederung: 'DLRG Musterstadt',
      fotoFehlt: veranstaltung.fotoAbfragen ? 'Mila' : '',
      begruendung: 'Alle Plätze sind vergeben.',
      storno: '32,50 €',
      betreffDerAbrechnung: 'Reisekosten',
      betrag: '84,60 €',
      auszahlung: 'in den nächsten Tagen',
      transportiert: 'Zelte und Technik',
      satz: '0,30 € je km',
      abgabeBis: '15. Juni',
      nachricht: 'Danke fürs Fahren.',
      anlassDerFahrt: `Du hast bei „${veranstaltung.name}“ Material gefahren. Dafür kannst du deine Kilometer abrechnen.`,
      anzahl: '3',
      namen: 'Mila Petersen, Emre Aydin und Lotta Hansen',
    },
    links: { ...kontoLinks([], veranstaltung), FORMULAR: '#', ANMELDUNGEN: '#' },
    tickets: [
      {
        name: 'Mila Petersen',
        gliederung: 'DLRG Musterstadt',
        wann: zeitraum(veranstaltung.beginn, veranstaltung.ende),
        wo: veranstaltung.ort?.name ?? '–',
      },
    ],
    grund: `Du bekommst diese E-Mail, weil Mila Petersen für „${veranstaltung.name}“ angemeldet ist.`,
  }
}

export const emailAutomatischVorschauProcedure = defineProtectedMutateProcedure({
  key: 'automatischVorschau',
  recht: 'emails.ansehen',
  inputSchema: z.strictObject({ veranstaltungId, betreff: z.string().max(200), inhalt: inhaltSchema }),
  async handler({ ctx, input: { veranstaltungId, ...text } }) {
    requireVeranstaltung(ctx, 'emails.ansehen', veranstaltungId)
    const veranstaltung = await ladeMailVeranstaltung(veranstaltungId)
    const { variables, subject, template, rahmen } = baueAutomatisch(
      text,
      veranstaltung,
      await ladeAussehen(veranstaltungId),
      beispielwerte(veranstaltung)
    )
    return { betreff: subject, html: (await mailVorschau(template, { ...variables, subject }, rahmen)) ?? '' }
  },
})

// Aussehen

const aussehenSchema = z.strictObject({
  logoId: z.string().uuid().nullable(),
  farbe: z.enum(mailfarben.map(({ wert }) => wert) as [string, ...string[]]),
  titelbild: titelbildSchema.refine((wert) => wert !== 'standard'),
  fussName: z.string().trim().min(1, 'Der Name fehlt.').max(100),
  grussformel: z.string().trim().max(300),
  grundNennen: z.boolean(),
  gliederungName: z.boolean(),
  gliederungTitelbild: z.boolean(),
})

export const emailAussehenGetProcedure = defineProtectedQueryProcedure({
  key: 'aussehen',
  recht: 'emails.ansehen',
  inputSchema: z.strictObject({ veranstaltungId }),
  async handler({ ctx, input }) {
    requireVeranstaltung(ctx, 'emails.ansehen', input.veranstaltungId)
    return { darfAendern: hatRechtFuer(ctx, recht, input), aussehen: await ladeAussehen(input.veranstaltungId) }
  },
})

export const emailAussehenPatchProcedure = defineProtectedMutateProcedure({
  key: 'aussehenPatch',
  recht,
  inputSchema: z.strictObject({ veranstaltungId, daten: aussehenSchema }),
  async handler({ ctx, input: { veranstaltungId, daten } }) {
    requireVeranstaltung(ctx, recht, veranstaltungId)
    await prisma.mailaussehen.upsert({ where: { veranstaltungId }, create: { ...daten, veranstaltungId }, update: daten })
    await notiere(ctx, veranstaltungId, 'Aussehen der E-Mails geändert')
  },
})

export const emailAussehenVorschauProcedure = defineProtectedMutateProcedure({
  key: 'aussehenVorschau',
  recht: 'emails.ansehen',
  inputSchema: z.strictObject({ veranstaltungId, daten: aussehenSchema }),
  async handler({ ctx, input: { veranstaltungId, daten } }) {
    requireVeranstaltung(ctx, 'emails.ansehen', veranstaltungId)
    const veranstaltung = await ladeMailVeranstaltung(veranstaltungId)
    const { texte, tickets = [], grund } = beispielwerte(veranstaltung)
    const vorlage = startvorlagen[0]!
    const { html } = await baueRundmail(
      { ...vorlage, titelbild: 'standard' },
      { veranstaltung, gliederung: null, schreibt: '' },
      daten,
      {
        anmeldungIds: [],
        werte: {
          vorname: texte.vorname!,
          kinder: texte.kinder!,
          kinderVoll: texte.kinderVoll!,
          gliederung: texte.gliederung!,
          fotoFehlt: '',
          grund,
          tickets,
        },
      }
    )
    return { html }
  },
})

/** Macht aus einer hochgeladenen Datei ein Bild für E-Mails. Danach ist es ohne Login abrufbar. */
export const emailBildAnlegenProcedure = defineProtectedMutateProcedure({
  key: 'bildAnlegen',
  recht: ['emails.bearbeiten', 'emails.vorlagen'],
  inputSchema: z.strictObject({ fileId: z.string().uuid() }),
  async handler({ ctx, input: { fileId } }) {
    await requireOwnNewFiles(ctx.accountId, [fileId])
    const { mimetype } = await prisma.file.findUniqueOrThrow({ where: { id: fileId }, select: { mimetype: true } })
    if (!mimetype || !bildtypen.includes(mimetype)) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Bilder in E-Mails müssen PNG, JPEG oder GIF sein.' })
    }
    const { id } = await prisma.mailbild.create({ data: { fileId }, select: { id: true } })
    return { id, url: bildAdresse(id) }
  },
})

/** WebP zeigen einige Programme für E-Mails nicht an */
export const bildtypen = ['image/png', 'image/jpeg', 'image/gif']

