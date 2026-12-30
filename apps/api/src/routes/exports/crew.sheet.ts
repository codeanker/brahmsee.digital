import type { Context } from 'hono'

import { MahlzeitTypeMapping } from '../../client.js'
import { antwortText } from '../../services/crew/angabe.js'
import { vorOrt } from '../../services/crew/aufenthalt.js'
import { ladeCrew, ladeCrewFelder } from '../../services/crew/laden.js'
import { hatRechtFuer } from '../../util/zugriff.js'
import { sendWorkbook } from './helpers/sendWorkbook.js'
import type { AuthorizeResults } from './middleware/authorize.js'

const tagText = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: 'UTC' })
const wochentag = new Intl.DateTimeFormat('de-DE', { weekday: 'short', timeZone: 'UTC' })
const naechsterTag = (tag: Date) => new Date(tag.getTime() + 24 * 60 * 60 * 1000)

/** Übernachtungen, Mahlzeiten und Angaben der Crew. Dafür braucht es eine Rolle für die ganze Veranstaltung. */
export async function veranstaltungCrew(ctx: Context<{ Variables: AuthorizeResults }>) {
  const { account, actor, query } = ctx.var
  const { veranstaltungId } = query
  if (!veranstaltungId || !hatRechtFuer(actor, 'crew.ansehen', { veranstaltungId })) {
    return ctx.text('Forbidden', 403)
  }
  const [{ personen, aufgaben, haeuser, naechte, mahlzeiten }, felder] = await Promise.all([
    ladeCrew(veranstaltungId),
    ladeCrewFelder(veranstaltungId),
  ])
  const aufgabe = new Map(aufgaben.map(({ id, name }) => [id, name]))
  const zimmer = new Map(haeuser.flatMap(({ name, raeume }) => raeume.map((raum) => [raum.id, `${name}, ${raum.name}`])))
  const zeilen = personen.map((eintrag) => ({
    ...eintrag,
    vorn: [
      `${eintrag.person.firstname} ${eintrag.person.lastname}`,
      (eintrag.aufgabeId && aufgabe.get(eintrag.aufgabeId)) ?? '',
    ],
    zeitraum: vorOrt(eintrag),
    schlaeft: new Set(eintrag.naechte.map((nacht) => nacht.getTime())),
  }))
  const kopf = ['Person', 'Aufgabe']

  return sendWorkbook(ctx, account, 'Crew', [
    {
      name: 'Übernachtung',
      kopf: [
        ...kopf,
        'Zimmer',
        'Anreise',
        'Ankunft',
        'Abreise',
        ...naechte.map((nacht) => `${wochentag.format(nacht)} auf ${wochentag.format(naechsterTag(nacht))}`),
        'Nächte',
        'Wunsch',
      ],
      breiten: [28, 14, 28, 12, 10, 12, ...naechte.map(() => 11), 8, 40],
      zeilen: zeilen.map(({ vorn, zeitraum, schlaeft, raumId, ankunft, unterkunftWunsch }) => [
        ...vorn,
        (raumId && zimmer.get(raumId)) ?? '',
        zeitraum ? tagText.format(zeitraum.von) : '',
        ankunft ?? '',
        zeitraum ? tagText.format(zeitraum.bis) : '',
        ...naechte.map((nacht) => (schlaeft.has(nacht.getTime()) ? 1 : 0)),
        schlaeft.size,
        unterkunftWunsch ?? '',
      ]),
    },
    {
      name: 'Mahlzeiten',
      kopf: [...kopf, ...mahlzeiten.map(({ type, date }) => `${tagText.format(date)} ${MahlzeitTypeMapping[type].human}`)],
      breiten: [28, 14, ...mahlzeiten.map(() => 22)],
      zeilen: zeilen.map(({ vorn, mahlzeitIds }) => [...vorn, ...mahlzeiten.map(({ id }) => (mahlzeitIds.includes(id) ? 1 : 0))]),
    },
    {
      name: 'Angaben',
      kopf: [...kopf, ...felder.map(({ name }) => name), 'T-Shirt'],
      breiten: [28, 14, ...felder.map(() => 22), 12],
      zeilen: zeilen.map(({ vorn, angaben, tshirtGroesse }) => [
        ...vorn,
        ...felder.map(({ id, type }) => antwortText(type, angaben[id])),
        tshirtGroesse?.name ?? '',
      ]),
    },
  ])
}
