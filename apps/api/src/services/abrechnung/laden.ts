import type { Prisma } from '@prisma/client'

import prisma from '../../prisma.js'
import { personName } from '../finanzen/laden.js'
import { tshirtPreis } from '../tshirt/rechnen.js'
import { fasseZusammen, keineBetraege, plus, rechneAenderung, rechneAnspruch, zusammen, type AnspruchAngaben, type Betraege } from './rechnen.js'

export const regelnSelect = {
  beginn: true,
  meldeschluss: true,
  stornoBezug: true,
  stornoEinheit: true,
  stornoNachBeginn: true,
  stornoTshirtVoll: true,
  stornoErsatzpersonFrei: true,
  stornoBegruendung: true,
  stornoStufen: { select: { tage: true, wert: true } },
  tshirts: { select: { aktiv: true, preisVorbestellt: true, crewKostenlos: true, imBeitragEnthalten: true } },
} satisfies Prisma.VeranstaltungSelect

const anmeldungSelect = {
  id: true,
  createdAt: true,
  status: true,
  beitragAbweichend: true,
  abgemeldetAm: true,
  stornoAbweichend: true,
  abweichungBegruendung: true,
  abmeldegrund: true,
  tshirtBestellt: true,
  person: { select: { firstname: true, lastname: true, email: true } },
  customFieldValues: {
    where: { field: { name: { equals: 'Mitgliedsnummer', mode: 'insensitive' } } },
    select: { value: true },
  },
  unterveranstaltung: {
    select: {
      type: true,
      teilnahmegebuehr: true,
      gliederung: { select: { id: true, name: true, edv: true } },
      veranstaltung: { select: regelnSelect },
    },
  },
  laufpositionen: {
    where: { lauf: { stand: 'FESTGESCHRIEBEN' } },
    select: { beitrag: true, storno: true, tshirt: true, tshirtStueck: true },
  },
} satisfies Prisma.AnmeldungSelect

type Anmeldung = Prisma.AnmeldungGetPayload<{ select: typeof anmeldungSelect }>

const bisherige = ({ laufpositionen }: Pick<Anmeldung, 'laufpositionen'>): Betraege | undefined =>
  laufpositionen.length === 0 ? undefined : laufpositionen.reduce<Betraege>(plus, keineBetraege)

function angabenVon({ unterveranstaltung, ...anmeldung }: Anmeldung): AnspruchAngaben {
  const { type, teilnahmegebuehr, veranstaltung } = unterveranstaltung
  const { tshirts } = veranstaltung
  const { status, beitragAbweichend, abgemeldetAm, stornoAbweichend, tshirtBestellt } = anmeldung
  return {
    status,
    beitrag: teilnahmegebuehr,
    beitragAbweichend,
    abgemeldetAm,
    stornoAbweichend,
    tshirtBestellt,
    tshirtPreis: tshirts?.aktiv ? tshirtPreis(tshirts, type) : 0,
  }
}

const anspruchVon = (anmeldung: Anmeldung) =>
  rechneAnspruch(angabenVon(anmeldung), anmeldung.unterveranstaltung.veranstaltung)

/** Was eine einzelne Person zu zahlen hat und was davon schon abgerechnet ist */
export async function ladeAnspruch(anmeldungId: string) {
  const anmeldung = await prisma.anmeldung.findUniqueOrThrow({ where: { id: anmeldungId }, select: anmeldungSelect })
  const lauf = await prisma.laufposition.findFirst({
    where: { anmeldungId, lauf: { stand: 'FESTGESCHRIEBEN' } },
    orderBy: { lauf: { nummer: 'desc' } },
    select: { lauf: { select: { nummer: true, festgeschriebenAm: true } } },
  })
  const anspruch = anspruchVon(anmeldung)
  return {
    anspruch,
    /** Grundlage der Rechnung, damit die Oberfläche eine Abmeldung vorab durchrechnen kann */
    angaben: angabenVon(anmeldung),
    regeln: anmeldung.unterveranstaltung.veranstaltung,
    abmeldegrund: anmeldung.abmeldegrund,
    begruendung: anmeldung.abweichungBegruendung,
    /** Letzter Lauf, in dem die Person steht */
    lauf: lauf?.lauf ?? null,
    offen: zusammen(anspruch) - zusammen(bisherige(anmeldung) ?? keineBetraege),
  }
}

/** E-Mail der Person, die eine Gliederung verwaltet. Die Gliederung selbst hat keine Adresse. */
async function ladeGliederungEmails(gliederungIds: string[]) {
  const zugriffe = await prisma.gliederungToAccount.findMany({
    where: {
      gliederungId: { in: gliederungIds },
      role: 'DELEGATIONSLEITER',
      confirmedByGliederung: true,
      confirmByGliederungToken: null,
      account: { status: 'AKTIV', role: 'GLIEDERUNG_ADMIN' },
    },
    orderBy: { id: 'desc' },
    select: { gliederungId: true, account: { select: { email: true } } },
  })
  return new Map(zugriffe.map(({ gliederungId, account }) => [gliederungId, account.email]))
}

const alsTag = (datum: Date) => new Date(datum.toISOString().slice(0, 10))

function mitgliedsnummer([antwort]: Anmeldung['customFieldValues']) {
  const wert = antwort?.value
  return typeof wert === 'string' || typeof wert === 'number' ? String(wert) : null
}

/** Rechnet den Entwurf: alle Personen, bei denen sich seit den festgeschriebenen Läufen etwas geändert hat */
export async function berechneLauf(veranstaltungId: string, tx: Prisma.TransactionClient = prisma) {
  const [anmeldungen, fruehere] = await Promise.all([
    tx.anmeldung.findMany({
      where: {
        unterveranstaltung: { veranstaltungId },
        OR: [
          { status: 'BESTAETIGT' },
          { status: 'STORNIERT', abgemeldetAm: { not: null } },
          { laufpositionen: { some: { lauf: { stand: 'FESTGESCHRIEBEN' } } } },
        ],
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: anmeldungSelect,
    }),
    tx.abrechnungslauf.count({ where: { veranstaltungId, stand: 'FESTGESCHRIEBEN' } }),
  ])
  const emails = await ladeGliederungEmails(anmeldungen.map(({ unterveranstaltung }) => unterveranstaltung.gliederung.id))
  /** Der ganze Beitrag oder Storno der Person, nicht nur der Unterschied. Er lässt sich im Entwurf ändern. */
  const anzeige = new Map<string, { betrag: number; nachRegel: number; tage: number | null }>()
  const positionen = anmeldungen
    .flatMap((anmeldung) => {
      const anspruch = anspruchVon(anmeldung)
      const aenderung = rechneAenderung(anmeldung.status, anspruch, bisherige(anmeldung), fruehere === 0)
      if (aenderung === null) return []
      const { gliederung } = anmeldung.unterveranstaltung
      anzeige.set(anmeldung.id, {
        betrag: anspruch.beitrag + anspruch.storno,
        nachRegel: anspruch.nachRegel,
        tage: anspruch.tage,
      })
      return [
        {
          ...aenderung,
          anmeldungId: anmeldung.id,
          person: personName(anmeldung.person),
          email: anmeldung.person.email,
          mitgliedsnummer: mitgliedsnummer(anmeldung.customFieldValues),
          gliederungId: gliederung.id,
          gliederungName: gliederung.name,
          gliederungEdv: gliederung.edv,
          gliederungEmail: emails.get(gliederung.id) ?? null,
          datum: alsTag(anmeldung.abgemeldetAm ?? anmeldung.createdAt),
          regel: anspruch.regel,
          abweichend: anspruch.abweichend,
          begruendung: anspruch.abweichend ? anmeldung.abweichungBegruendung : null,
        },
      ]
    })
    .sort((a, b) => a.gliederungName.localeCompare(b.gliederungName, 'de', { numeric: true }))
  const summen = fasseZusammen(positionen.map((position) => ({ ...position, gruppe: position.gliederungId })))
  return { positionen, anzeige, summen, ergebnis: summen.ergebnis }
}
