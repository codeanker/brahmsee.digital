import { AnmeldungStatus, Essgewohnheit, NahrungsmittelIntoleranz } from '@prisma/client'
import z from 'zod'

import { platzhalter, titelbilder, ziele, type Auswahl, type MailInhalt, type MailKnoten, type Platzhalter, type Ziel } from './inhalt.js'

const adresse = z
  .string()
  .trim()
  .max(1000)
  .refine(
    (wert) => {
      try {
        return ['https:', 'http:', 'mailto:', 'tel:'].includes(new URL(wert).protocol)
      } catch {
        return false
      }
    },
    { message: 'Ein Link muss mit https:// beginnen.' }
  )

const marks = z
  .array(
    z.union([
      z.object({ type: z.enum(['bold', 'italic']) }),
      // TipTap speichert auch target, rel und class. In die E-Mail kommt nur die Adresse.
      z.object({ type: z.literal('link'), attrs: z.object({ href: adresse }) }),
    ])
  )
  .optional()

const wort = z.discriminatedUnion('type', [
  z.object({ type: z.literal('text'), text: z.string().max(10_000), marks }),
  z.object({
    type: z.literal('platzhalter'),
    attrs: z.object({ name: z.enum(Object.keys(platzhalter) as [Platzhalter, ...Platzhalter[]]) }),
    marks,
  }),
  z.object({ type: z.literal('hardBreak') }),
])
const zeile = z.array(wort).max(500).optional()

const absatz = z.object({ type: z.literal('paragraph'), content: zeile })

const listenpunkt: z.ZodType<MailKnoten> = z.lazy(() =>
  z.object({ type: z.literal('listItem'), content: z.array(z.union([absatz, liste])).max(50) })
) as z.ZodType<MailKnoten>
const liste = z.object({ type: z.enum(['bulletList', 'orderedList']), content: z.array(listenpunkt).max(200) })

const block = z.union([
  absatz,
  liste,
  z.object({ type: z.literal('heading'), attrs: z.object({ level: z.literal(2) }), content: zeile }),
  z.object({
    type: z.literal('angaben'),
    content: z
      .array(
        z.object({
          type: z.literal('angabe'),
          content: z.tuple([
            z.object({ type: z.literal('angabeName'), content: zeile }),
            z.object({ type: z.literal('angabeWert'), content: zeile }),
          ]),
        })
      )
      .min(1)
      .max(50),
  }),
  z
    .object({
      type: z.literal('schaltflaeche'),
      attrs: z.object({
        text: z.string().trim().min(1, 'Eine Schaltfläche hat keinen Text.').max(100),
        ziel: z.enum(Object.keys(ziele) as [Ziel, ...Ziel[]]),
        adresse: z.string().max(1000),
      }),
    })
    .refine(({ attrs }) => attrs.ziel !== 'ADRESSE' || adresse.safeParse(attrs.adresse).success, {
      message: 'Die Adresse einer Schaltfläche muss mit https:// beginnen.',
    }),
  z.object({ type: z.literal('bild'), attrs: z.object({ bildId: z.string().uuid(), text: z.string().max(300) }) }),
  z.object({ type: z.literal('ticket') }),
  z.object({ type: z.literal('kontohinweis') }),
])

export const inhaltSchema = z.object({
  type: z.literal('doc'),
  content: z.array(block).max(200),
}) as unknown as z.ZodType<MailInhalt>

export const titelbildSchema = z.union([
  z.enum(['standard', 'ohne']),
  z.enum(titelbilder.map(({ wert }) => wert) as [string, ...string[]]),
  z.string().uuid(),
])

const alter = z.number().int().min(0).max(120).nullable()

export const auswahlSchema = z.strictObject({
  gruppe: z.enum(['TEILNEHMENDE', 'CREW', 'GLIEDERUNGEN']),
  gliederungIds: z.array(z.string().uuid()).max(500),
  status: z.nativeEnum(AnmeldungStatus),
  fotoFehlt: z.boolean(),
  tshirtFehlt: z.boolean(),
  alterVon: alter,
  alterBis: alter,
  essgewohnheit: z.nativeEnum(Essgewohnheit).nullable(),
  intoleranz: z.nativeEnum(NahrungsmittelIntoleranz).nullable(),
  anmeldungIds: z.array(z.string().uuid()).max(500),
}) satisfies z.ZodType<Auswahl>
