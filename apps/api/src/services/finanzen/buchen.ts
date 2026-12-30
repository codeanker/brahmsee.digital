import { Prisma, type PostenZweck } from '@prisma/client'
import { TRPCError } from '@trpc/server'

import prisma from '../../prisma.js'

type Tx = Prisma.TransactionClient

/** Bereich und Name, unter denen ein Posten entsteht, wenn ihn vorher niemand angelegt hat */
export const vorgesehen: Record<PostenZweck, { bereich: string; name: string }> = {
  TEILNAHMEBEITRAEGE: { bereich: 'Unterkunft', name: 'Teilnahmebeiträge' },
  TSHIRTS: { bereich: 'Material und T-Shirts', name: 'T-Shirts' },
  TSHIRT_VERKAUF: { bereich: 'Material und T-Shirts', name: 'T-Shirts, freier Verkauf' },
  KIOSK: { bereich: 'Verpflegung', name: 'Kiosk' },
  REISEKOSTEN: { bereich: 'Reisekosten und Sonstiges', name: 'Fahrtkosten Helfende' },
  KASSENDIFFERENZEN: { bereich: 'Reisekosten und Sonstiges', name: 'Kassendifferenzen' },
}

export const bereichsnamen = [
  'Unterkunft',
  'Versicherung',
  'Fahrzeuge',
  'Material und T-Shirts',
  'Programm',
  'Verpflegung',
  'Reisekosten und Sonstiges',
]

/** Der Posten, auf den ein Bereich der Anwendung selbst bucht. Fehlt er, entsteht er hier. */
export async function sicherePosten(tx: Tx, veranstaltungId: string, zweck: PostenZweck) {
  const vorhanden = await tx.finanzposten.findUnique({ where: { veranstaltungId_zweck: { veranstaltungId, zweck } } })
  if (vorhanden) return vorhanden
  const { bereich, name } = vorgesehen[zweck]
  const { id: bereichId } = await tx.finanzbereich.upsert({
    where: { veranstaltungId_name: { veranstaltungId, name: bereich } },
    create: { veranstaltungId, name: bereich, position: bereichsnamen.indexOf(bereich) },
    update: {},
  })
  return tx.finanzposten.upsert({
    where: { bereichId_name: { bereichId, name } },
    create: { bereichId, name, zweck, veranstaltungId, position: 100 },
    update: { zweck },
  })
}

type Buchung = Omit<Prisma.FinanzbuchungUncheckedCreateInput, 'kassennummer'>

/** Sperrt die Kasse der Veranstaltung bis zum Ende der Transaktion, damit keine Nummer doppelt vergeben wird */
export const sperreKasse = (tx: Tx, veranstaltungId: string) =>
  tx.$queryRaw`SELECT id FROM "Veranstaltung" WHERE id = ${veranstaltungId} FOR UPDATE`

export async function naechsteKassennummer(tx: Tx, veranstaltungId: string) {
  await sperreKasse(tx, veranstaltungId)
  const { _max } = await tx.finanzbuchung.aggregate({ where: { veranstaltungId }, _max: { kassennummer: true } })
  return (_max.kassennummer ?? 0) + 1
}

/** Legt eine Buchung an. Gebuchte Barzahlungen bekommen die nächste Nummer im Kassenbuch. */
export async function buche(tx: Tx, daten: Buchung) {
  const bar = daten.zahlweg === 'KASSE' && (daten.stand ?? 'GEBUCHT') === 'GEBUCHT'
  return tx.finanzbuchung.create({
    data: { ...daten, kassennummer: bar ? await naechsteKassennummer(tx, daten.veranstaltungId) : null },
  })
}

/**
 * Hebt eine Buchung mit umgekehrtem Betrag auf. Die alte Zeile bleibt stehen, so zeigt das Kassenbuch beides.
 */
export async function bucheGegen(tx: Tx, id: string, { accountId, datum }: { accountId: string; datum: Date }) {
  const buchung = await tx.finanzbuchung.findUniqueOrThrow({ where: { id }, include: { gegenbuchung: true } })
  if (buchung.gegenbuchung || buchung.gegenbuchungZuId || buchung.stand !== 'GEBUCHT') {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Diese Buchung lässt sich nicht aufheben.' })
  }
  if (buchung.auszahlungId) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Das Geld ist schon ausgezahlt.' })
  }
  const { veranstaltungId, betreff, gegenueber, richtung, betrag, umsatzsteuer, zahlweg, postenId } = buchung
  return buche(tx, {
    veranstaltungId,
    betreff: `Gegenbuchung: ${betreff}`,
    gegenueber,
    richtung,
    betrag: -betrag,
    umsatzsteuer,
    zahlweg,
    postenId,
    datum,
    createdById: accountId,
    gegenbuchungZuId: id,
  })
}

export async function requirePosten(veranstaltungId: string, postenId: string) {
  const posten = await prisma.finanzposten.findFirst({ where: { id: postenId, veranstaltungId } })
  if (posten === null) throw new TRPCError({ code: 'BAD_REQUEST', message: 'Diesen Posten gibt es hier nicht.' })
  return posten
}
