import type { Prisma } from '@prisma/client'
import z from 'zod'

import { dateiAnsicht } from '../finanzen/laden.js'
import { haltSchema, ladeKarte, type Punkt } from './karte.js'

export const fahrtInclude = {
  orderBy: { position: 'asc' },
  include: { beleg: { include: { datei: true } } },
} satisfies Prisma.Reisekostenabrechnung$fahrtenArgs

type Fahrt = Prisma.ReisefahrtGetPayload<typeof fahrtInclude>

const orteSchema = z.array(haltSchema)
const rechnungSchema = z.array(z.object({ km: z.number(), satz: z.number(), betrag: z.number() }))
const verlaufSchema = z.array(z.tuple([z.number(), z.number()])).nullable()

export const leseOrte = (orte: Prisma.JsonValue) => orteSchema.parse(orte)

/** Eine gespeicherte Fahrt mit Karte und Beleg */
export async function zeigeFahrt({ beleg, orte, rechnung, verlauf, ...fahrt }: Fahrt) {
  const punkte: Punkt[] = verlaufSchema.parse(verlauf) ?? []
  return {
    id: fahrt.id,
    hinAm: fahrt.hinAm,
    hinZweck: fahrt.hinZweck,
    rueckAm: fahrt.rueckAm,
    rueckZweck: fahrt.rueckZweck,
    orte: leseOrte(orte),
    kmBerechnet: fahrt.kmBerechnet,
    minuten: fahrt.minuten,
    km: fahrt.km,
    abweichung: fahrt.abweichung,
    mitfahrende: fahrt.mitfahrende,
    rechnung: rechnungSchema.parse(rechnung),
    betrag: fahrt.betrag,
    karte: await ladeKarte(punkte),
    beleg: beleg && { id: beleg.id, ...(await dateiAnsicht(beleg.datei)) },
  }
}

/** „Fehmarn nach Nortorf und zurück“ */
export function streckenname(orte: { ort: string; text: string }[], zurueck: boolean) {
  const name = (ort: { ort: string; text: string } | undefined) => ort?.ort || ort?.text || '?'
  return `${name(orte[0])} nach ${name(orte.at(-1))}${zurueck ? ' und zurück' : ''}`
}
