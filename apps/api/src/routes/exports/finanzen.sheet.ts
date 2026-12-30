import type { BuchungStand, Zahlweg } from '@prisma/client'
import type { Context } from 'hono'

import { dayjs } from '@codeanker/helpers'

import prisma from '../../prisma.js'
import { ladeBereiche, personName } from '../../services/finanzen/laden.js'
import { rechneKassenbuch, rechnePlanUndIst } from '../../services/finanzen/rechnen.js'
import { hatRechtFuer } from '../../util/zugriff.js'
import { sendWorkbook } from './helpers/sendWorkbook.js'
import type { AuthorizeResults } from './middleware/authorize.js'

type Ctx = Context<{ Variables: AuthorizeResults }>

const euro = (cent: number) => cent / 100
const tag = (datum: Date) => dayjs(datum).format('DD.MM.YYYY')

const darf = ({ actor, query: { veranstaltungId } }: Ctx['var']) =>
  veranstaltungId !== undefined && hatRechtFuer(actor, 'finanzen.ansehen', { veranstaltungId }) ? veranstaltungId : undefined

/** Plan und Ist, dazu die Kalkulation */
export async function veranstaltungFinanzplan(ctx: Ctx) {
  const veranstaltungId = darf(ctx.var)
  if (!veranstaltungId) return ctx.text('Forbidden', 403)
  const bereiche = await ladeBereiche(veranstaltungId)
  const posten = bereiche.flatMap(({ name, posten }) => posten.map((eintrag) => ({ bereich: name, ...eintrag })))
  const summe = rechnePlanUndIst(posten)
  const kalk = (feld: 'kalkAusgaben' | 'kalkEinnahmen') => posten.reduce((n, eintrag) => n + eintrag[feld], 0)
  return sendWorkbook(ctx, ctx.var.account, 'Finanzplan', [
    {
      name: 'Plan und Ist',
      kopf: ['Bereich', 'Posten', 'Ausgaben Plan', 'Ausgaben Ist', 'Einnahmen Plan', 'Einnahmen Ist', 'Abweichung'],
      breiten: [28, 34, 16, 16, 16, 16, 14],
      zeilen: [
        ...posten.map((eintrag) => [
          eintrag.bereich,
          eintrag.name,
          euro(eintrag.planAusgaben),
          euro(eintrag.istAusgaben),
          euro(eintrag.planEinnahmen),
          euro(eintrag.istEinnahmen),
          euro(rechnePlanUndIst([eintrag]).abweichung),
        ]),
        ['Summe', '', euro(summe.planAusgaben), euro(summe.istAusgaben), euro(summe.planEinnahmen), euro(summe.istEinnahmen), euro(summe.abweichung)],
      ],
    },
    {
      name: 'Kalkulation',
      kopf: ['Bereich', 'Posten', 'Ausgaben', 'Einnahmen'],
      breiten: [28, 34, 16, 16],
      zeilen: [
        ...posten.map((eintrag) => [eintrag.bereich, eintrag.name, euro(eintrag.kalkAusgaben), euro(eintrag.kalkEinnahmen)]),
        ['Summe', '', euro(kalk('kalkAusgaben')), euro(kalk('kalkEinnahmen'))],
      ],
    },
  ])
}

const wege: Record<Zahlweg, string> = { BANK: 'Bank', KASSE: 'Barkasse', AUSGELEGT: 'Ausgelegt' }
const staende: Record<BuchungStand, string> = { ZU_PRUEFEN: 'Zu prüfen', GEBUCHT: 'Gebucht', ABGELEHNT: 'Abgelehnt' }

/** Alle Buchungen und das Kassenbuch. Kontonummern stehen nicht darin. */
export async function veranstaltungBuchungen(ctx: Ctx) {
  const veranstaltungId = darf(ctx.var)
  if (!veranstaltungId) return ctx.text('Forbidden', 403)
  const [plan, buchungen] = await Promise.all([
    prisma.finanzplan.findUnique({ where: { veranstaltungId }, select: { kassenanfang: true } }),
    prisma.finanzbuchung.findMany({
      where: { veranstaltungId },
      orderBy: [{ datum: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
      select: {
        datum: true,
        betreff: true,
        gegenueber: true,
        richtung: true,
        betrag: true,
        umsatzsteuer: true,
        zahlweg: true,
        stand: true,
        kassennummer: true,
        auszahlungId: true,
        posten: { select: { name: true } },
        person: { select: { firstname: true, lastname: true } },
        _count: { select: { belege: true } },
      },
    }),
  ])
  const bar = buchungen
    .filter(({ kassennummer }) => kassennummer !== null)
    .sort((a, b) => a.kassennummer! - b.kassennummer!)
  const anfang = plan?.kassenanfang ?? 0
  return sendWorkbook(ctx, ctx.var.account, 'Buchungen', [
    {
      name: 'Buchungen',
      kopf: ['Datum', 'Betreff', 'Von oder an', 'Posten', 'Ausgabe', 'Einnahme', 'Umsatzsteuer %', 'Bezahlt', 'Ausgelegt von', 'Stand', 'Belege'],
      breiten: [12, 40, 28, 28, 12, 12, 14, 12, 24, 14, 8],
      zeilen: buchungen.map((buchung) => [
        tag(buchung.datum),
        buchung.betreff,
        buchung.gegenueber,
        buchung.posten?.name ?? '',
        buchung.richtung === 'AUSGABE' ? euro(buchung.betrag) : null,
        buchung.richtung === 'EINNAHME' ? euro(buchung.betrag) : null,
        buchung.umsatzsteuer,
        wege[buchung.zahlweg],
        buchung.person ? personName(buchung.person) : '',
        buchung.auszahlungId ? 'Erstattet' : staende[buchung.stand],
        buchung._count.belege,
      ]),
    },
    {
      name: 'Kassenbuch',
      kopf: ['Nr.', 'Datum', 'Betreff', 'Posten', 'Ausgabe', 'Einnahme', 'Bestand'],
      breiten: [6, 12, 40, 28, 12, 12, 12],
      zeilen: [
        [null, '', 'Anfangsbestand', '', null, null, euro(anfang)],
        ...rechneKassenbuch(anfang, bar).zeilen.map((zeile) => [
          zeile.kassennummer,
          tag(zeile.datum),
          zeile.betreff,
          zeile.posten?.name ?? '',
          zeile.richtung === 'AUSGABE' ? euro(zeile.betrag) : null,
          zeile.richtung === 'EINNAHME' ? euro(zeile.betrag) : null,
          euro(zeile.bestand),
        ]),
      ],
    },
  ])
}
