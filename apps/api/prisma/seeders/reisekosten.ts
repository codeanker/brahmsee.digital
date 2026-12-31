import type { PrismaClient, ReisekostenStand } from '@prisma/client'
import { randomUUID } from 'node:crypto'

import { dayjs } from '@codeanker/helpers'

import { sicherePosten } from '../../src/services/finanzen/buchen.js'
import { personName } from '../../src/services/finanzen/laden.js'
import type { Punkt } from '../../src/services/reisekosten/karte.js'
import { abgabefrist, erstattung, rechneFahrt } from '../../src/services/reisekosten/rechnen.js'
import { ladeSaetze, requireSatz } from '../../src/services/reisekosten/saetze.js'

import { alsDatum, beginn, ende, testLogins, veranstaltungsname } from './daten.js'
import { belegDatei } from './finanzen.js'
import type { Seeder } from './index.js'

const ziel = { text: 'Waldheim am Brahmsee, Langwedel', ort: 'Langwedel', lat: 54.2145, lon: 9.9186 }

type Reise = {
  ort: string
  punkt: Punkt
  km: number
  stand: ReisekostenStand | 'ERSTATTET'
  /** Transportiert etwas und bekommt den festen Satz */
  material?: string
  /** Preis laut Beleg, dann mit der Bahn */
  bahn?: number
  umweg?: { km: number; grund: string }
}

const reisen: Reise[] = [
  { ort: 'Fehmarn', punkt: [54.4378, 11.1932], km: 128, stand: 'EINGEREICHT', material: 'Zelte und Technik' },
  { ort: 'Kiel', punkt: [54.3233, 10.1228], km: 0, stand: 'EINGEREICHT', bahn: 2_420 },
  {
    ort: 'Husum',
    punkt: [54.4766, 9.0511],
    km: 79,
    stand: 'EINGEREICHT',
    umweg: { km: 91, grund: 'Umleitung über Rendsburg, die Bundesstraße war gesperrt' },
  },
  { ort: 'Flensburg', punkt: [54.7937, 9.4469], km: 88, stand: 'FREIGEGEBEN' },
  { ort: 'Niebüll', punkt: [54.7884, 8.8296], km: 117, stand: 'ERSTATTET' },
  { ort: 'Lübeck', punkt: [53.8655, 10.6866], km: 86, stand: 'ERSTATTET', material: 'Sanitätsmaterial' },
  { ort: 'Heide', punkt: [54.1961, 9.0933], km: 61, stand: 'ERSTATTET' },
  { ort: 'Hamburg', punkt: [53.5503, 9.9937], km: 0, stand: 'ERSTATTET', bahn: 4_680 },
  { ort: 'Eutin', punkt: [54.1378, 10.618], km: 63, stand: 'ERSTATTET' },
  { ort: 'Eckernförde', punkt: [54.4734, 9.8367], km: 44, stand: 'ZURUECKGEGEBEN' },
]

/** Leicht geschwungene Linie, die auf der Karte wie eine Strecke aussieht */
function verlauf([lat, lon]: Punkt): Punkt[] {
  return Array.from({ length: 24 }, (_, i) => {
    const t = i / 23
    const bogen = Math.sin(t * Math.PI) * 0.06 + Math.sin(t * Math.PI * 4) * 0.012
    return [lat + (ziel.lat - lat) * t + bogen, lon + (ziel.lon - lon) * t + bogen / 2]
  })
}

/** Freigaben, Formulare und Abrechnungen der Crew in allen Ständen */
const createReisekosten: Seeder = async (prisma: PrismaClient) => {
  const { id: veranstaltungId } = await prisma.veranstaltung.findFirstOrThrow({
    where: { name: veranstaltungsname },
    select: { id: true },
  })
  const crew = { veranstaltungId, type: 'CREW' } as const
  if ((await prisma.reisekostenfreigabe.count({ where: { anmeldung: { unterveranstaltung: crew } } })) > 0) {
    return legeEigeneBelegeAn(prisma, veranstaltungId)
  }

  const [admin, anmeldungen, saetze] = await Promise.all([
    prisma.account.findUniqueOrThrow({ where: { email: testLogins.admin.email } }),
    prisma.anmeldung.findMany({
      where: { unterveranstaltung: crew, status: 'BESTAETIGT', accountId: null, person: { account: null } },
      orderBy: { id: 'asc' },
      take: reisen.length + 5,
      select: {
        id: true,
        anreise: true,
        abreise: true,
        person: { select: { id: true, firstname: true, lastname: true } },
      },
    }),
    ladeSaetze(),
  ])
  const vonId = admin.id
  const satz = requireSatz(saetze, alsDatum(ende))
  const abgabeBis = abgabefrist(alsDatum(ende), satz.frist)
  const vorbereitung = { name: 'Vorbereitungstreffen', datum: alsDatum(dayjs().subtract(3, 'week')) }

  const mitKonto: { anmeldung: (typeof anmeldungen)[number]; accountId: string; freigabeId: string }[] = []
  for (const [i, anmeldung] of anmeldungen.entries()) {
    const reise = reisen[i - 1]
    // Die letzten beiden haben noch kein Konto und kein Formular
    const ohne = i > reisen.length + 2
    const { id: accountId } = ohne
      ? { id: '' }
      : await prisma.account.create({
          data: {
            email: i === 0 ? testLogins.crew.email : `crew.${i + 1}@example.org`,
            role: 'USER',
            zugang: 'TEILNEHMEND',
            status: 'AKTIV',
            activatedAt: new Date(),
            person: { connect: { id: anmeldung.person.id } },
            bankverbindung:
              i <= reisen.length
                ? { create: { inhaber: personName(anmeldung.person), iban: 'DE89370400440532013000' } }
                : undefined,
          },
        })
    const { id: freigabeId } = await prisma.reisekostenfreigabe.create({
      data: {
        anmeldungId: anmeldung.id,
        material: reise?.material !== undefined,
        transportiert: reise?.material,
        hinfahrtAm: anmeldung.anreise ?? alsDatum(beginn),
        rueckfahrtAm: anmeldung.abreise ?? alsDatum(ende),
        termine: i % 3 === 0 ? { create: vorbereitung } : undefined,
        weitereFahrten: i === 0,
        nachricht:
          i === 0 ? 'Danke für deine Hilfe beim Vorbereitungstreffen. Trag bitte auch diese Fahrt ein.' : undefined,
        abgabeBis,
        gesendetAm: i > reisen.length ? undefined : dayjs().subtract(5, 'day').toDate(),
        vonId,
      },
    })
    mitKonto.push({ anmeldung, accountId, freigabeId })
  }

  const auszahlung = await prisma.auszahlung.create({
    data: {
      veranstaltungId,
      ausfuehrenAm: alsDatum(ende.add(10, 'day')),
      verwendungszweck: `Reisekosten und Auslagen ${veranstaltungsname}`,
      kontoInhaber: 'DLRG-Jugend Testverband',
      kontoIban: 'DE02120300000000202051',
      createdById: vonId,
    },
  })
  const posten = await prisma.$transaction((tx) => sicherePosten(tx, veranstaltungId, 'REISEKOSTEN'))

  for (const [i, { ort, punkt, km, stand, material, bahn, umweg }] of reisen.entries()) {
    const eintrag = mitKonto[i + 1]
    if (!eintrag) continue
    const { anmeldung, accountId, freigabeId } = eintrag
    const gefahren = umweg?.km ?? km
    const rechnung = bahn ? [] : rechneFahrt({ km: gefahren, richtungen: 2 }, satz, material !== undefined)
    const betrag = bahn ?? erstattung(rechnung)
    const eingereichtAm = ende
      .add(2 + (i % 4), 'day')
      .hour(18)
      .toDate()
    const geprueft = stand === 'FREIGEGEBEN' || stand === 'ERSTATTET'
    const [hinAm, rueckAm] = [anmeldung.anreise ?? alsDatum(beginn), anmeldung.abreise ?? alsDatum(ende)]
    // Beim Zurückgeben verschwindet die Buchung, bis die Person neu einreicht
    const buchung =
      stand === 'ZURUECKGEGEBEN'
        ? null
        : await prisma.finanzbuchung.create({
            data: {
              veranstaltungId,
              datum: rueckAm,
              betreff: bahn ? 'Reisekosten, Bahn und Bus' : 'Reisekosten, Auto',
              gegenueber: personName(anmeldung.person),
              richtung: 'AUSGABE',
              betrag,
              zahlweg: 'AUSGELEGT',
              stand: geprueft ? 'GEBUCHT' : 'ZU_PRUEFEN',
              postenId: posten.id,
              personId: anmeldung.person.id,
              iban: 'DE89370400440532013000',
              kontoinhaber: personName(anmeldung.person),
              createdById: accountId,
              geprueftVonId: geprueft ? vonId : undefined,
              geprueftAm: geprueft ? ende.add(7, 'day').toDate() : undefined,
              auszahlungId: stand === 'ERSTATTET' ? auszahlung.id : undefined,
            },
          })
    const beleg =
      bahn === undefined
        ? null
        : await prisma.beleg.create({
            data: {
              notiz: `Fahrkarte ${ort}`,
              betrag: bahn,
              von: { connect: { id: accountId } },
              veranstaltung: { connect: { id: veranstaltungId } },
              buchung: buchung ? { connect: { id: buchung.id } } : undefined,
              datei: { create: await belegDatei(60 + i, accountId, `fahrkarte-${randomUUID().slice(0, 4)}.png`) },
            },
          })
    await prisma.reisekostenabrechnung.create({
      data: {
        freigabeId,
        art: bahn ? 'BAHN' : 'AUTO',
        stand: stand === 'ERSTATTET' ? 'FREIGEGEBEN' : stand,
        material: material !== undefined,
        betrag,
        eingereichtAm,
        nachricht: stand === 'ZURUECKGEGEBEN' ? 'Bitte trag noch ein, wer bei dir im Auto saß.' : undefined,
        geprueftAm: geprueft || stand === 'ZURUECKGEGEBEN' ? ende.add(7, 'day').toDate() : undefined,
        geprueftVonId: geprueft || stand === 'ZURUECKGEGEBEN' ? vonId : undefined,
        buchungId: buchung?.id,
        fahrten: {
          create: {
            hinAm,
            hinZweck: 'Hinfahrt',
            rueckAm,
            rueckZweck: 'Rückfahrt',
            orte: [{ text: ort, ort, lat: punkt[0], lon: punkt[1] }, ziel],
            kmBerechnet: bahn ? undefined : km,
            minuten: bahn ? undefined : Math.round(km * 0.85),
            verlauf: bahn ? undefined : verlauf(punkt),
            km: bahn ? undefined : gefahren,
            abweichung: umweg?.grund,
            rechnung,
            betrag,
            belegId: beleg?.id,
          },
        },
      },
    })
  }
  await legeEigeneBelegeAn(prisma, veranstaltungId)
}

/** Was das Testkonto der Crew selbst fotografiert und eingereicht hat */
async function legeEigeneBelegeAn(prisma: PrismaClient, veranstaltungId: string) {
  const konto = await prisma.account.findUnique({
    where: { email: testLogins.crew.email },
    select: { id: true, person: { select: { id: true, firstname: true, lastname: true } }, _count: { select: { belege: true } } },
  })
  if (!konto || konto._count.belege > 0) return
  const belege = [
    { notiz: 'Bahnfahrt Vorbereitungstreffen', betrag: 48_40, tage: 9, stand: 'ZU_PRUEFEN' },
    { notiz: 'Bastelmaterial', betrag: 23_15, tage: 16, stand: 'GEBUCHT' },
    { notiz: 'Moderationskarten und Stifte', betrag: 34_40, tage: 20, stand: undefined },
    { notiz: 'Besichtigung am Brahmsee', betrag: 7_50, tage: 27, stand: undefined },
  ] as const
  for (const [i, { notiz, betrag, tage, stand }] of belege.entries()) {
    const tag = dayjs().subtract(tage, 'day')
    const buchung =
      stand &&
      (await prisma.finanzbuchung.create({
        data: {
          veranstaltungId,
          datum: alsDatum(tag),
          betreff: notiz,
          gegenueber: personName(konto.person),
          richtung: 'AUSGABE',
          betrag,
          zahlweg: 'AUSGELEGT',
          stand,
          personId: konto.person.id,
          iban: 'DE89370400440532013000',
          kontoinhaber: personName(konto.person),
          createdById: konto.id,
        },
      }))
    await prisma.beleg.create({
      data: {
        notiz,
        betrag,
        createdAt: tag.toDate(),
        von: { connect: { id: konto.id } },
        veranstaltung: stand ? { connect: { id: veranstaltungId } } : undefined,
        buchung: buchung ? { connect: { id: buchung.id } } : undefined,
        datei: { create: await belegDatei(80 + i, konto.id, `foto-${i + 1}.png`) },
      },
    })
  }
}

export default createReisekosten
