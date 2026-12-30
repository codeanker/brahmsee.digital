import { fakerDE as faker } from '@faker-js/faker'
import type { Prisma, PrismaClient } from '@prisma/client'
import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import { dayjs } from '@codeanker/helpers'

import { berechneLauf } from '../../src/services/abrechnung/laden.js'
import { uploadDir } from '../../src/services/file/helpers/getFileUrl.js'
import { buche, sicherePosten } from '../../src/services/finanzen/buchen.js'
import { muenzen, rechneSchlafplatz, scheine } from '../../src/services/finanzen/rechnen.js'

import { kindPerson } from './anmeldungen.js'
import { alsDatum, beginn, ende, testLogins, vergangenerName, veranstaltungsname } from './daten.js'
import type { Seeder } from './index.js'
import { alsPng } from './png.js'

const imTag = (abstand: number) => alsDatum(beginn.add(abstand, 'day'))

/** Ausgaben und Einnahmen der Kalkulation in Euro */
const bereiche: {
  name: string
  posten: [name: string, ausgaben: number, einnahmen: number, zweck?: Prisma.FinanzpostenCreateInput['zweck']][]
}[] = [
  {
    name: 'Unterkunft',
    posten: [
      ['Teilnahmebeiträge', 0, 0, 'TEILNAHMEBEITRAEGE'],
      ['Folie für Zelte', 60, 0],
    ],
  },
  { name: 'Versicherung', posten: [['Elektronikversicherung', 120, 0]] },
  {
    name: 'Fahrzeuge',
    posten: [
      ['Sprinter Miete', 400, 0],
      ['Anhänger Miete', 80, 0],
    ],
  },
  {
    name: 'Material und T-Shirts',
    posten: [
      ['Plakate, Schilder', 100, 0],
      ['Papier', 50, 0],
      ['T-Shirts', 900, 1000, 'TSHIRTS'],
      ['T-Shirts, freier Verkauf', 0, 150, 'TSHIRT_VERKAUF'],
    ],
  },
  {
    name: 'Programm',
    posten: [
      ['Basteln', 250, 0],
      ['Spielemobil', 100, 0],
      ['Großspielgeräte', 200, 0],
      ['Reserve Programm', 150, 0],
    ],
  },
  {
    name: 'Verpflegung',
    posten: [
      ['Kiosk', 300, 450, 'KIOSK'],
      ['Getränke', 200, 0],
      ['Waffelteig', 80, 0],
      ['Helfende beim Aufbau', 250, 0],
    ],
  },
  {
    name: 'Reisekosten und Sonstiges',
    posten: [
      ['Fahrtkosten Helfende', 600, 0, 'REISEKOSTEN'],
      ['Spenden', 0, 0],
      ['Kassendifferenzen', 0, 0, 'KASSENDIFFERENZEN'],
    ],
  },
]

const grundlage = { zahlende: 90, helfende: 30, naechte: ende.diff(beginn, 'day'), beitrag: 6500, zuschuss: 150_000 }
const schlafplaetze = [
  { name: 'Häuser', personen: 24, preisProNacht: 1400, zahlend: true },
  { name: 'Zelte', personen: 66, preisProNacht: 1000, zahlend: true },
  { name: 'Häuser, Helfende', personen: 30, preisProNacht: 1400, zahlend: false },
]

type Bewegung = {
  tag: number
  posten: string
  betreff: string
  gegenueber: string
  /** Cent, Einnahmen sind positiv */
  betrag: number
  zahlweg?: 'BANK' | 'KASSE'
  /** Mit Foto der Rechnung */
  beleg?: boolean
}

const bewegungen: Bewegung[] = [
  {
    tag: -40,
    posten: 'Elektronikversicherung',
    betreff: 'Elektronikversicherung',
    gegenueber: 'Versicherung',
    betrag: -12_480,
    beleg: true,
  },
  {
    tag: -30,
    posten: 'Plakate, Schilder',
    betreff: 'Plakate und Wegweiser',
    gegenueber: 'Druckerei',
    betrag: -9_240,
    beleg: true,
  },
  { tag: -12, posten: 'Papier', betreff: 'Papier und Laminierfolie', gegenueber: 'Bürobedarf', betrag: -4_135 },
  {
    tag: -9,
    posten: 'T-Shirts',
    betreff: 'T-Shirts, 110 Stück',
    gegenueber: 'Textildruck',
    betrag: -88_000,
    beleg: true,
  },
  { tag: -5, posten: 'Kiosk', betreff: 'Ware für den Kiosk', gegenueber: 'Großmarkt', betrag: -20_940, beleg: true },
  {
    tag: -5,
    posten: 'Getränke',
    betreff: 'Getränke, erste Lieferung',
    gegenueber: 'Getränkehandel',
    betrag: -17_860,
    beleg: true,
  },
  {
    tag: -2,
    posten: 'Helfende beim Aufbau',
    betreff: 'Essen am Mittwoch',
    gegenueber: 'Supermarkt',
    betrag: -11_635,
    zahlweg: 'KASSE',
    beleg: true,
  },
  {
    tag: -1,
    posten: 'Helfende beim Aufbau',
    betreff: 'Essen am Donnerstag',
    gegenueber: 'Supermarkt',
    betrag: -12_490,
    zahlweg: 'KASSE',
    beleg: true,
  },
  {
    tag: -1,
    posten: 'Basteln',
    betreff: 'Klebeband, Kabelbinder',
    gegenueber: 'Baumarkt',
    betrag: -3_480,
    zahlweg: 'KASSE',
  },
  {
    tag: 0,
    posten: 'Sprinter Miete',
    betreff: 'Diesel für den Sprinter',
    gegenueber: 'Tankstelle',
    betrag: -6_650,
    zahlweg: 'KASSE',
    beleg: true,
  },
  {
    tag: 1,
    posten: 'Waffelteig',
    betreff: 'Waffelteig, 15 Liter',
    gegenueber: 'Bäckerei',
    betrag: -8_025,
    zahlweg: 'KASSE',
  },
  {
    tag: 1,
    posten: 'Spielemobil',
    betreff: 'Spielemobil',
    gegenueber: 'Kreisjugendring',
    betrag: -10_000,
    zahlweg: 'KASSE',
    beleg: true,
  },
  {
    tag: 1,
    posten: 'T-Shirts, freier Verkauf',
    betreff: 'T-Shirts am Infostand, 6 Stück',
    gegenueber: 'Infostand',
    betrag: 7_800,
    zahlweg: 'KASSE',
  },
  {
    tag: 2,
    posten: 'Basteln',
    betreff: 'Bastelmaterial nachgekauft',
    gegenueber: 'Bastelladen',
    betrag: -5_270,
    zahlweg: 'KASSE',
  },
  {
    tag: 2,
    posten: 'T-Shirts, freier Verkauf',
    betreff: 'T-Shirts am Infostand, 4 Stück',
    gegenueber: 'Infostand',
    betrag: 5_200,
    zahlweg: 'KASSE',
  },
  {
    tag: 4,
    posten: 'Sprinter Miete',
    betreff: 'Sprinter, 6 Tage',
    gegenueber: 'Autovermietung',
    betrag: -36_000,
    beleg: true,
  },
  { tag: 4, posten: 'Anhänger Miete', betreff: 'Anhänger, 6 Tage', gegenueber: 'Verleih', betrag: -8_000, beleg: true },
  { tag: 5, posten: 'Großspielgeräte', betreff: 'Großspielgeräte', gegenueber: 'Verleih', betrag: -20_000 },
  { tag: 5, posten: 'Spenden', betreff: 'Spende für die Hüpfburg', gegenueber: 'Spende', betrag: 10_000 },
  {
    tag: 7,
    posten: 'Häuser, Teilnehmende',
    betreff: 'Unterkunft in Häusern',
    gegenueber: 'Waldheim am Brahmsee',
    betrag: -100_800,
    beleg: true,
  },
  {
    tag: 7,
    posten: 'Zelte, Teilnehmende',
    betreff: 'Unterkunft in Zelten',
    gegenueber: 'Waldheim am Brahmsee',
    betrag: -204_000,
    beleg: true,
  },
  {
    tag: 7,
    posten: 'Häuser, Helfende',
    betreff: 'Unterkunft der CREW',
    gegenueber: 'Waldheim am Brahmsee',
    betrag: -130_200,
    beleg: true,
  },
]

const kioskartikel = [
  ['Eis am Stiel', 45, 100, 120, 9],
  ['Wassereis', 12, 30, 100, 18],
  ['Schokoriegel', 42, 100, 80, 11],
  ['Fruchtgummi, Tüte', 35, 80, 96, 8],
  ['Chips, kleine Tüte', 48, 120, 40, 6],
  ['Limonade 0,33 l', 38, 100, 120, 17],
  ['Wasser 0,5 l', 19, 50, 60, 18],
] as const
/** Einnahmen je Tag ab dem Beginn, in Cent */
const kiosktage = [8_470, 16_240, 15_120, 3_840]
const wechselgeld = 5_000

/** Kleinste Zahl an Scheinen und Münzen für einen Betrag */
function stueckelung(cent: number) {
  const stueck: Record<string, number> = {}
  let rest = cent
  for (const wert of [...scheine, ...muenzen]) {
    if (rest >= wert) stueck[wert] = Math.floor(rest / wert)
    rest %= wert
  }
  return stueck
}

/** Gezeichneter Kassenbon mit grauen Zeilen statt Text */
function zeichneBeleg(nummer: number) {
  const [breite, hoehe] = [360, 520]
  return alsPng(breite, hoehe, (x, y) => {
    const imBlatt = x > 50 && x < 310 && y > 24 && y < 496
    if (!imBlatt) return [203, 213, 225]
    const zeile = Math.floor((y - 60) / 26)
    const imText = y > 60 && (y - 60) % 26 < 9 && zeile < 15
    const links = 70 + (zeile === 0 ? 50 : 0)
    const lang = 60 + ((zeile * 37 + nummer * 23) % 80)
    const betrag = zeile > 2 && x > 250 && x < 290
    if (imText && zeile !== 1 && ((x > links && x < links + lang) || betrag))
      return zeile === 14 ? [30, 41, 59] : [148, 163, 184]
    return [255, 255, 255]
  })
}

/** Legt das gezeichnete Bild wie eine hochgeladene Datei ab */
export async function belegDatei(nummer: number, vonId: string, filename: string) {
  const [key, bild] = [randomUUID(), zeichneBeleg(nummer)]
  await mkdir(uploadDir, { recursive: true })
  await writeFile(join(uploadDir, key), bild)
  return {
    provider: 'LOCAL',
    key,
    filename,
    mimetype: 'image/png',
    size: bild.length,
    uploaded: true,
    uploadedAt: new Date(),
    uploadedById: vonId,
  } as const
}

/** Kalkulation mit Bereichen und Posten, auch als Plan */
async function legeKalkulationAn(prisma: PrismaClient, veranstaltungId: string, anteil = 1) {
  const euro = (betrag: number) => Math.round(betrag * anteil) * 100
  await prisma.finanzplan.upsert({
    where: { veranstaltungId },
    create: { veranstaltungId, ...grundlage, uebernommenAm: beginn.subtract(5, 'month').toDate() },
    update: { ...grundlage, uebernommenAm: beginn.subtract(5, 'month').toDate() },
  })
  for (const [position, { name, posten }] of bereiche.entries()) {
    await prisma.finanzbereich.create({
      data: {
        veranstaltungId,
        name,
        position,
        posten: {
          create: posten.map(([name, ausgaben, einnahmen, zweck], position) => ({
            name,
            zweck,
            position: position + 10,
            veranstaltung: { connect: { id: veranstaltungId } },
            kalkAusgaben: euro(ausgaben),
            planAusgaben: euro(ausgaben),
            kalkEinnahmen: euro(einnahmen),
            planEinnahmen: zweck === 'TEILNAHMEBEITRAEGE' ? grundlage.zahlende * grundlage.beitrag : euro(einnahmen),
          })),
        },
      },
    })
  }
  const { id: bereichId } = await prisma.finanzbereich.findUniqueOrThrow({
    where: { veranstaltungId_name: { veranstaltungId, name: 'Unterkunft' } },
  })
  for (const [position, platz] of schlafplaetze.entries()) {
    const posten = await prisma.finanzposten.create({
      data: {
        veranstaltungId,
        bereichId,
        position: position + 11,
        name: platz.zahlend ? `${platz.name}, Teilnehmende` : platz.name,
        planAusgaben: rechneSchlafplatz(grundlage, platz).kosten,
      },
    })
    await prisma.kalkulationsschlafplatz.create({ data: { ...platz, position, veranstaltungId, postenId: posten.id } })
  }
}

/** Erster Lauf festgeschrieben, danach haben sich zwei abgemeldet und einige nachgemeldet. Der zweite ist Entwurf. */
async function legeLaeufeAn(prisma: PrismaClient, veranstaltungId: string, adminId: string) {
  faker.seed(2029)
  const { id: unterveranstaltungId, gliederungId } = await prisma.unterveranstaltung.findFirstOrThrow({
    where: { veranstaltungId, type: 'GLIEDERUNG' },
    orderBy: { id: 'asc' },
  })
  const abgemeldet: string[] = []
  for (let i = 0; i < 2; i++) {
    const { id } = await prisma.anmeldung.create({
      data: {
        unterveranstaltung: { connect: { id: unterveranstaltungId } },
        person: { create: kindPerson(gliederungId) },
        status: 'BESTAETIGT',
        createdAt: dayjs().subtract(30, 'day').toDate(),
        accessToken: randomUUID(),
      },
    })
    abgemeldet.push(id)
  }

  const angaben = {
    zahlungsziel: 14,
    buchhaltungskonto: '8400',
    kostenstelle: 'LKT',
    createdById: adminId,
    veranstaltungId,
  }
  const { positionen } = await berechneLauf(veranstaltungId)
  const spaeter = positionen.filter(({ anmeldungId }) => !abgemeldet.includes(anmeldungId)).slice(-4)
  await prisma.abrechnungslauf.create({
    data: {
      ...angaben,
      nummer: 1,
      stand: 'FESTGESCHRIEBEN',
      rechnungsdatum: imTag(-10),
      festgeschriebenAm: beginn.subtract(10, 'day').hour(17).toDate(),
      festgeschriebenVonId: adminId,
      exportiertAm: beginn.subtract(10, 'day').hour(17).minute(5).toDate(),
      positionen: { createMany: { data: positionen.filter((position) => !spaeter.includes(position)) } },
    },
  })
  for (const [i, id] of abgemeldet.entries()) {
    await prisma.anmeldung.update({
      where: { id },
      data: {
        status: 'STORNIERT',
        abgemeldetAm: imTag(i === 0 ? -9 : -3),
        abmeldegrund: i === 0 ? 'Krank geworden' : 'Kommt doch nicht mit',
      },
    })
  }
  await prisma.abrechnungslauf.create({ data: { ...angaben, nummer: 2, rechnungsdatum: imTag(10) } })
}

/** Kalkulation, Buchungen, Kasse, Kiosk und Abrechnungsläufe, so wie sie nach der Veranstaltung stehen */
const createFinanzen: Seeder = async (prisma: PrismaClient) => {
  const veranstaltung = await prisma.veranstaltung.findFirstOrThrow({
    where: { name: veranstaltungsname },
    select: { id: true },
  })
  const veranstaltungId = veranstaltung.id
  if ((await prisma.finanzbereich.count({ where: { veranstaltungId } })) > 0) return

  // Aus dem Vorjahr lässt sich die Kalkulation übernehmen
  const vorige = await prisma.veranstaltung.findFirst({
    where: { name: vergangenerName },
    select: { id: true, _count: { select: { finanzbereiche: true } } },
  })
  if (vorige && vorige._count.finanzbereiche === 0) await legeKalkulationAn(prisma, vorige.id, 0.9)
  await legeKalkulationAn(prisma, veranstaltungId)

  const { id: adminId } = await prisma.account.findUniqueOrThrow({ where: { email: testLogins.admin.email } })
  await prisma.finanzplan.update({
    where: { veranstaltungId },
    data: {
      kassenanfang: 50_000,
      kassenanfangAm: imTag(-2),
      kasseVerantwortlich: 'Ole Brodersen',
      kioskWechselgeld: wechselgeld,
      kontoInhaber: 'DLRG-Jugend Testverband',
      // Beispielkonto aus der Dokumentation der Banken
      kontoIban: 'DE02120300000000202051',
    },
  })
  const posten = await prisma.finanzposten.findMany({ where: { veranstaltungId } })
  const postenId = (name: string) => posten.find((eintrag) => eintrag.name === name)!.id

  await prisma.kioskartikel.createMany({
    data: kioskartikel.map(([name, einkauf, preis, gekauft, rest], position) => ({
      veranstaltungId,
      name,
      einkauf,
      preis,
      gekauft,
      rest,
      position,
    })),
  })

  let bestand = 50_000
  for (const tag of Array.from({ length: 52 }, (_, i) => i - 40)) {
    const datum = imTag(tag)
    for (const [i, bewegung] of bewegungen.entries()) {
      if (bewegung.tag !== tag) continue
      const { betreff, gegenueber, betrag, zahlweg = 'BANK', beleg = false } = bewegung
      const buchung = await buche(prisma, {
        veranstaltungId,
        datum,
        betreff,
        gegenueber,
        richtung: betrag > 0 ? 'EINNAHME' : 'AUSGABE',
        betrag: Math.abs(betrag),
        umsatzsteuer: betrag < 0 && zahlweg === 'BANK' ? 19 : undefined,
        zahlweg,
        postenId: postenId(bewegung.posten),
        createdById: adminId,
      })
      if (zahlweg === 'KASSE') bestand += betrag
      if (beleg) {
        await prisma.beleg.create({
          data: {
            veranstaltung: { connect: { id: veranstaltungId } },
            buchung: { connect: { id: buchung.id } },
            von: { connect: { id: adminId } },
            datei: { create: await belegDatei(i, adminId, `beleg-${i + 1}.png`) },
          },
        })
      }
    }

    const einnahmen = kiosktage[tag]
    if (einnahmen !== undefined) {
      const { id: buchungId } = await buche(prisma, {
        veranstaltungId,
        datum,
        betreff: `Kiosk, ${dayjs(datum).format('dddd')}`,
        gegenueber: 'Kiosk',
        richtung: 'EINNAHME',
        betrag: einnahmen,
        zahlweg: 'KASSE',
        postenId: postenId('Kiosk'),
        createdById: adminId,
      })
      bestand += einnahmen
      const gezaehlt = einnahmen + wechselgeld
      await prisma.kioskabschluss.create({
        data: {
          veranstaltungId,
          datum,
          stueck: stueckelung(gezaehlt),
          gezaehlt,
          ausKasse: 0,
          wechselgeld,
          einnahmen,
          gezaehltMit: 'Kaja Thomsen',
          createdById: adminId,
          buchungId,
        },
      })
    }

    // Am letzten Tag ist die Kasse noch nicht gezählt, am zweiten fehlt ein kleiner Betrag
    if (tag < -2 || tag > 2) continue
    const fehlt = tag === 1 ? 140 : 0
    const gezaehlt = bestand - fehlt
    const differenz =
      fehlt === 0
        ? null
        : await buche(prisma, {
            veranstaltungId,
            datum,
            betreff: `Differenz der Zählung vom ${dayjs(datum).format('dddd')}`,
            gegenueber: 'Kasse',
            richtung: 'AUSGABE',
            betrag: fehlt,
            zahlweg: 'KASSE',
            postenId: (await sicherePosten(prisma, veranstaltungId, 'KASSENDIFFERENZEN')).id,
            createdById: adminId,
          })
    await prisma.kassenzaehlung.create({
      data: {
        veranstaltungId,
        datum,
        stueck: stueckelung(gezaehlt),
        gezaehlt,
        soll: bestand,
        gezaehltVon: 'Ole Brodersen',
        geprueftVon: 'Meike Andresen',
        createdById: adminId,
        buchungId: differenz?.id,
      },
    })
    bestand = gezaehlt
  }

  // Noch zu prüfen und noch nicht zugeordnet
  const { id: vonId, person } = await prisma.account.findUniqueOrThrow({
    where: { email: 'hinnerk.paulsen@example.org' },
    select: { id: true, person: { select: { id: true } } },
  })
  const auslage = await buche(prisma, {
    veranstaltungId,
    datum: imTag(3),
    betreff: 'Ersatzbirnen für den Beamer',
    gegenueber: 'Hinnerk Paulsen',
    richtung: 'AUSGABE',
    betrag: 3_895,
    zahlweg: 'AUSGELEGT',
    stand: 'ZU_PRUEFEN',
    personId: person.id,
    iban: 'DE89370400440532013000',
    kontoinhaber: 'Hinnerk Paulsen',
    createdById: vonId,
  })
  const eingang = [
    { notiz: 'Beamer', betrag: 3_895, buchungId: auslage.id, vonId },
    { notiz: 'Müllbeutel und Spülmittel', betrag: 2_340, vonId },
    { notiz: 'Baumarkt, Samstag', betrag: null, vonId: adminId },
    { notiz: 'Klebeband, Kabelbinder', betrag: 3_480, vonId: adminId },
  ]
  for (const [i, { vonId, buchungId, ...beleg }] of eingang.entries()) {
    await prisma.beleg.create({
      data: {
        ...beleg,
        veranstaltung: { connect: { id: veranstaltungId } },
        buchung: buchungId ? { connect: { id: buchungId } } : undefined,
        von: { connect: { id: vonId } },
        datei: { create: await belegDatei(40 + i, vonId, `foto-${i + 1}.png`) },
      },
    })
  }

  await legeLaeufeAn(prisma, veranstaltungId, adminId)
}

export default createFinanzen
