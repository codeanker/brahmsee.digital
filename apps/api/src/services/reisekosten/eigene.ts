import { ReisekostenArt, Role, type Prisma } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import { formatDate } from '@codeanker/helpers'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure, defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import logActivity from '../../util/activity.js'
import { kurzeIban } from '../../util/iban.js'
import { heute, type Actor } from '../../util/zugriff.js'
import { sicherePosten } from '../finanzen/buchen.js'
import { accountName, personName } from '../finanzen/laden.js'
import { centSchema } from '../finanzen/plan.js'
import { tagSchema } from '../veranstaltung/veranstaltung.schema.js'
import { istAbgelaufen } from './freigaben.js'
import { berechneStrecke, haltSchema, hatKartendienst, ladeKarte, sucheAdressen, type Halt } from './karte.js'
import { fahrtInclude, zeigeFahrt } from './laden.js'
import { erstattung, rechneFahrt } from './rechnen.js'
import { ladeSaetze, requireSatz } from './saetze.js'

const roleIds = [Role.ADMIN, Role.GLIEDERUNG_ADMIN, Role.USER]
const id = z.string().uuid()

/** Das eigene Formular. Ein fremdes gibt es für den Account nicht. */
async function requireEigeneFreigabe({ accountId }: Actor, freigabeId: string) {
  const freigabe = await prisma.reisekostenfreigabe.findFirst({
    where: {
      id: freigabeId,
      anmeldung: { status: 'BESTAETIGT', OR: [{ accountId }, { person: { account: { id: accountId } } }] },
    },
    include: {
      termine: { orderBy: { datum: 'asc' }, select: { name: true, datum: true } },
      von: accountName,
      anmeldung: {
        select: {
          id: true,
          person: { select: { id: true, firstname: true, lastname: true, address: true } },
          unterveranstaltung: {
            select: {
              veranstaltung: {
                select: { id: true, name: true, ende: true, ort: { select: { name: true, address: true } } },
              },
            },
          },
        },
      },
    },
  })
  if (freigabe === null) throw new TRPCError({ code: 'NOT_FOUND', message: 'Dieses Formular ist nicht für dich.' })
  return freigabe
}

type Adresse = { street: string; streetNumber: string; zip: string; city: string; lat: number | null; lon: number | null }

function alsHalt(adresse: Adresse | null | undefined): Halt | null {
  if (!adresse) return null
  const { street, streetNumber, zip, city, lat, lon } = adresse
  return { text: `${street} ${streetNumber}, ${zip} ${city}`, ort: city, lat, lon }
}

const leer: Halt = { text: '', ort: '', lat: null, lon: null }

/** Ohne Koordinaten sucht der Kartendienst die Adresse. Findet er sie nicht, bleibt der Text stehen. */
async function mitKoordinaten(halt: Halt): Promise<Halt> {
  if (halt.text === '' || (halt.lat !== null && halt.lon !== null)) return halt
  const [treffer] = await sucheAdressen(halt.text)
  return treffer ? { ...halt, ort: halt.ort || treffer.ort, lat: treffer.lat, lon: treffer.lon } : halt
}

export const reisekostenEigeneProcedure = defineProtectedQueryProcedure({
  key: 'eigene',
  roleIds,
  inputSchema: z.strictObject({ freigabeId: id }),
  async handler({ ctx, input: { freigabeId } }) {
    const freigabe = await requireEigeneFreigabe(ctx, freigabeId)
    const { person, unterveranstaltung } = freigabe.anmeldung
    const { veranstaltung } = unterveranstaltung
    const [saetze, konto, abrechnungen] = await Promise.all([
      ladeSaetze(),
      prisma.bankverbindung.findUnique({ where: { accountId: ctx.accountId } }),
      prisma.reisekostenabrechnung.findMany({
        where: { freigabeId },
        orderBy: { createdAt: 'asc' },
        include: { fahrten: fahrtInclude, buchung: { select: { auszahlungId: true } } },
      }),
    ])
    const satz = requireSatz(saetze, freigabe.hinfahrtAm ?? veranstaltung.ende)
    const [start, ziel] = await Promise.all([
      mitKoordinaten((satz.startVorschlagen && alsHalt(person.address)) || leer),
      mitKoordinaten(alsHalt(veranstaltung.ort?.address) ?? { ...leer, text: veranstaltung.ort?.name ?? '' }),
    ])
    return {
      id: freigabe.id,
      person: personName(person),
      veranstaltung: { id: veranstaltung.id, name: veranstaltung.name },
      erlaubt: freigabe.erlaubt,
      von: freigabe.von && personName(freigabe.von.person),
      material: freigabe.material,
      transportiert: freigabe.transportiert,
      nachricht: freigabe.nachricht,
      weitereFahrten: freigabe.weitereFahrten,
      abgabeBis: freigabe.abgabeBis,
      abgelaufen: istAbgelaufen(freigabe.abgabeBis),
      konto: konto && { inhaber: konto.inhaber, iban: kurzeIban(konto.iban) },
      kartendienst: hatKartendienst(),
      saetze,
      vorlage: {
        start,
        ziel,
        hinfahrtAm: freigabe.hinfahrtAm,
        rueckfahrtAm: freigabe.rueckfahrtAm,
        termine: freigabe.termine,
      },
      abrechnungen: await Promise.all(
        abrechnungen.map(async ({ fahrten, buchung, ...abrechnung }) => ({
          id: abrechnung.id,
          art: abrechnung.art,
          stand: abrechnung.stand,
          material: abrechnung.material,
          betrag: abrechnung.betrag,
          nachricht: abrechnung.nachricht,
          eingereichtAm: abrechnung.eingereichtAm,
          ausgezahlt: !!buchung?.auszahlungId,
          fahrten: await Promise.all(fahrten.map(zeigeFahrt)),
        }))
      ),
    }
  },
})

/** Vorschläge für eine Adresse. Nur für Personen mit Formular, damit niemand den Dienst anders nutzt. */
export const reisekostenAdressenProcedure = defineProtectedQueryProcedure({
  key: 'adressen',
  roleIds,
  inputSchema: z.strictObject({ freigabeId: id, text: z.string().trim().min(3).max(200) }),
  async handler({ ctx, input: { freigabeId, text } }) {
    await requireEigeneFreigabe(ctx, freigabeId)
    return sucheAdressen(text)
  },
})

const orteSchema = z.array(haltSchema).min(2).max(8)

/** Kilometer und Karte zu den Adressen. Leer, wenn der Kartendienst nichts liefert. */
export const reisekostenStreckeProcedure = defineProtectedQueryProcedure({
  key: 'strecke',
  roleIds,
  inputSchema: z.strictObject({ freigabeId: id, orte: orteSchema, tag: tagSchema }),
  async handler({ ctx, input: { freigabeId, orte, tag } }) {
    await requireEigeneFreigabe(ctx, freigabeId)
    const strecke = await berechneStrecke(orte, requireSatz(await ladeSaetze(), tag).strecke)
    return strecke && { km: strecke.km, minuten: strecke.minuten, karte: await ladeKarte(strecke.verlauf) }
  },
})

const text = (laenge: number) =>
  z
    .string()
    .trim()
    .max(laenge)
    .nullish()
    .transform((wert) => wert || null)

const fahrtSchema = z.strictObject({
  hinAm: tagSchema.nullable(),
  hinZweck: text(100),
  rueckAm: tagSchema.nullable(),
  rueckZweck: text(100),
  orte: orteSchema,
  /** Kilometer einer Richtung, nur wenn sie von der Berechnung abweichen oder es keine gibt */
  km: z.number().int().min(1).max(5000).nullable(),
  abweichung: text(300),
  mitfahrende: text(200),
  /** Nur bei Bahn und Bus */
  betrag: centSchema.nullable(),
  belegId: id.nullable(),
})
type Eingabe = z.output<typeof fahrtSchema>

const fehlt = (message: string) => new TRPCError({ code: 'BAD_REQUEST', message })

/** Was zum Einreichen vollständig sein muss. Ein Entwurf darf Lücken haben. */
function pruefeVollstaendig(
  art: ReisekostenArt,
  fahrten: { eingabe: Eingabe; km: number | null; kmBerechnet: number | null; satz: { abweichungErlaubt: boolean; belegPflicht: boolean } }[]
) {
  if (fahrten.length === 0) throw fehlt('Trage mindestens eine Fahrt ein.')
  for (const { eingabe, km, kmBerechnet, satz } of fahrten) {
    const { hinAm, rueckAm, orte, betrag, belegId, abweichung } = eingabe
    if (!hinAm && !rueckAm) throw fehlt('Zu jeder Fahrt gehört ein Datum.')
    if ([hinAm, rueckAm].some((tag) => tag !== null && tag > heute())) throw fehlt('Eine Fahrt liegt noch in der Zukunft.')
    if (hinAm && rueckAm && rueckAm < hinAm) throw fehlt('Die Rückfahrt liegt vor der Hinfahrt.')
    if (orte.some((ort) => ort.text === '')) throw fehlt('Trage ein, von wo nach wo du gefahren bist.')
    if (art === 'BAHN') {
      if (!betrag) throw fehlt('Trage den Betrag vom Beleg ein.')
      if (!belegId && satz.belegPflicht) throw fehlt('Bei Bahn und Bus gehört zu jeder Fahrt ein Beleg.')
      continue
    }
    if (km === null) throw fehlt('Zu einer Fahrt fehlen die Kilometer.')
    if (kmBerechnet !== null && km !== kmBerechnet) {
      if (!satz.abweichungErlaubt) throw fehlt('Es gelten die berechneten Kilometer.')
      if (!abweichung) throw fehlt('Begründe, warum die Kilometer abweichen.')
    }
  }
}

/** Speichert das Formular als Entwurf oder reicht es ein. Kilometer und Beträge rechnet immer der Server. */
export const reisekostenSpeichernProcedure = defineProtectedMutateProcedure({
  key: 'speichern',
  roleIds,
  inputSchema: z.strictObject({
    freigabeId: id,
    /** Ohne ID entsteht eine neue Abrechnung */
    id: id.optional(),
    art: z.nativeEnum(ReisekostenArt),
    fahrten: z.array(fahrtSchema).max(30),
    einreichen: z.boolean(),
  }),
  async handler({ ctx, input: { freigabeId, id, art, fahrten, einreichen } }) {
    const freigabe = await requireEigeneFreigabe(ctx, freigabeId)
    if (!freigabe.erlaubt) throw new TRPCError({ code: 'FORBIDDEN', message: 'Die Freigabe wurde zurückgenommen.' })
    const { veranstaltung } = freigabe.anmeldung.unterveranstaltung
    const vorhandene = await prisma.reisekostenabrechnung.findMany({ where: { freigabeId }, select: { id: true, art: true, stand: true } })
    const alte = vorhandene.find((abrechnung) => abrechnung.id === id)
    if (id && !alte) throw new TRPCError({ code: 'NOT_FOUND' })
    if (alte && alte.stand !== 'ENTWURF' && alte.stand !== 'ZURUECKGEGEBEN') {
      throw fehlt('Diese Abrechnung ist eingereicht und lässt sich nicht mehr ändern.')
    }
    // Eine zweite Abrechnung derselben Art braucht die Erlaubnis für weitere Fahrten
    if (!alte && !freigabe.weitereFahrten && vorhandene.some((abrechnung) => abrechnung.art === art && abrechnung.stand !== 'ABGELEHNT')) {
      throw fehlt('Diese Fahrten hast du schon abgerechnet.')
    }
    // Hin und zurück können verschiedene Strecken sein, deshalb zählen die Richtungen und nicht die Einträge
    const richtungen = fahrten.reduce((n, { hinAm, rueckAm }) => n + (hinAm && rueckAm ? 2 : 1), 0)
    if (art === 'AUTO' && !freigabe.weitereFahrten && richtungen > 2 * (1 + freigabe.termine.length)) {
      throw fehlt('Weitere Fahrten sind für dich nicht freigegeben.')
    }
    if (einreichen && alte?.stand !== 'ZURUECKGEGEBEN' && istAbgelaufen(freigabe.abgabeBis)) {
      throw fehlt(`Einreichen konntest du bis zum ${formatDate(freigabe.abgabeBis)}. Melde dich bei der Veranstaltungsleitung.`)
    }

    const saetze = await ladeSaetze()
    const rechne = async (eingabe: Eingabe) => {
      const satz = requireSatz(saetze, eingabe.hinAm ?? eingabe.rueckAm ?? veranstaltung.ende)
      const strecke = art === 'AUTO' ? await berechneStrecke(eingabe.orte, satz.strecke) : null
      const kmBerechnet = strecke?.km ?? null
      const km = art === 'AUTO' ? (eingabe.km ?? kmBerechnet) : null
      const richtungen = Number(eingabe.hinAm !== null) + Number(eingabe.rueckAm !== null)
      const rechnung = km === null ? [] : rechneFahrt({ km, richtungen }, satz, freigabe.material)
      const betrag = art === 'BAHN' ? (eingabe.betrag ?? 0) : erstattung(rechnung)
      return { eingabe, satz, strecke, kmBerechnet, km, rechnung, betrag }
    }
    // Nacheinander, damit gleiche Strecken den Kartendienst nur einmal fragen
    const gerechnet: Awaited<ReturnType<typeof rechne>>[] = []
    for (const eingabe of fahrten) gerechnet.push(await rechne(eingabe))
    if (einreichen) pruefeVollstaendig(art, gerechnet)
    const betrag = gerechnet.reduce((n, fahrt) => n + fahrt.betrag, 0)
    const belegIds = fahrten.flatMap(({ belegId }) => belegId ?? [])

    const konto = await prisma.bankverbindung.findUnique({ where: { accountId: ctx.accountId } })
    if (einreichen && konto === null) throw fehlt('Trage zuerst ein, auf welches Konto das Geld gehen soll.')

    const { person } = freigabe.anmeldung
    const gespeichert = await prisma.$transaction(async (tx) => {
      const daten = { art, betrag, material: freigabe.material && art === 'AUTO' }
      if (alte) {
        const { count } = await tx.reisekostenabrechnung.updateMany({
          where: { id: alte.id, stand: { in: ['ENTWURF', 'ZURUECKGEGEBEN'] } },
          data: daten,
        })
        if (count === 0) throw fehlt('Diese Abrechnung ist eingereicht und lässt sich nicht mehr ändern.')
      }
      const abrechnungId = alte?.id ?? (await tx.reisekostenabrechnung.create({ data: { freigabeId, ...daten } })).id
      await tx.reisefahrt.deleteMany({ where: { abrechnungId } })
      const frei = await tx.beleg.count({
        where: { id: { in: belegIds }, vonId: ctx.accountId, buchungId: null, fahrt: null },
      })
      if (frei !== belegIds.length) throw fehlt('Ein Beleg gehört schon zu einer anderen Abrechnung.')
      await tx.reisefahrt.createMany({
        data: gerechnet.map(({ eingabe, strecke, kmBerechnet, km, rechnung, betrag }, position): Prisma.ReisefahrtCreateManyInput => ({
          abrechnungId,
          position,
          hinAm: eingabe.hinAm,
          hinZweck: eingabe.hinZweck,
          rueckAm: eingabe.rueckAm,
          rueckZweck: eingabe.rueckZweck,
          orte: eingabe.orte,
          kmBerechnet,
          minuten: strecke?.minuten,
          verlauf: strecke?.verlauf,
          km,
          abweichung: km === kmBerechnet ? null : eingabe.abweichung,
          mitfahrende: eingabe.mitfahrende,
          rechnung,
          betrag,
          belegId: art === 'BAHN' ? eingabe.belegId : null,
        })),
      })
      if (!einreichen) return abrechnungId

      const tage = fahrten.flatMap(({ hinAm, rueckAm }) => [hinAm, rueckAm]).filter((tag) => tag !== null)
      const posten = await sicherePosten(tx, veranstaltung.id, 'REISEKOSTEN')
      const buchung = await tx.finanzbuchung.create({
        data: {
          veranstaltungId: veranstaltung.id,
          datum: new Date(Math.max(...tage.map((tag) => tag.getTime()))),
          betreff: art === 'BAHN' ? 'Reisekosten, Bahn und Bus' : 'Reisekosten, Auto',
          gegenueber: personName(person),
          richtung: 'AUSGABE',
          betrag,
          zahlweg: 'AUSGELEGT',
          stand: 'ZU_PRUEFEN',
          postenId: posten.id,
          personId: person.id,
          iban: konto!.iban,
          kontoinhaber: konto!.inhaber,
          createdById: ctx.accountId,
        },
      })
      await tx.beleg.updateMany({
        where: { id: { in: belegIds } },
        data: { buchungId: buchung.id, veranstaltungId: veranstaltung.id },
      })
      await tx.reisekostenabrechnung.update({
        where: { id: abrechnungId },
        data: { stand: 'EINGEREICHT', eingereichtAm: new Date(), nachricht: null, buchungId: buchung.id },
      })
      return abrechnungId
    })
    if (einreichen) {
      await logActivity({
        type: 'CREATE',
        description: 'Reisekosten eingereicht',
        subjectType: 'anmeldung',
        subjectId: freigabe.anmeldung.id,
        causerId: ctx.accountId,
      })
    }
    return { id: gespeichert }
  },
})

/** Löscht einen Entwurf. Seine Belege liegen danach wieder bei den eigenen Belegen. */
export const reisekostenEntwurfRemoveProcedure = defineProtectedMutateProcedure({
  key: 'entwurfRemove',
  roleIds,
  inputSchema: z.strictObject({ freigabeId: id, id }),
  async handler({ ctx, input }) {
    await requireEigeneFreigabe(ctx, input.freigabeId)
    const { count } = await prisma.reisekostenabrechnung.deleteMany({ where: { ...input, stand: 'ENTWURF' } })
    if (count === 0) throw fehlt('Diese Abrechnung lässt sich nicht löschen.')
  },
})
