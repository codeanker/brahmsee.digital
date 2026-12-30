import { dayjs } from '@codeanker/helpers'
import type { Context } from 'hono'

import { ladeVerpflegung } from '../../services/verpflegung/laden.js'
import { zaehle, type Mengen } from '../../services/verpflegung/zaehlen.js'
import { MahlzeitTypeMapping } from '../../types/enums/mappings/index.js'
import { sendWorkbook } from './helpers/sendWorkbook.js'
import type { AuthorizeResults } from './middleware/authorize.js'

const spalten: [keyof Mengen, string][] = [
  ['personen', 'Personen'],
  ['unter16', 'Unter 16'],
  ['omnivor', 'Omnivor'],
  ['vegetarisch', 'Vegetarisch'],
  ['vegan', 'Vegan'],
  ['ohneSchwein', 'Ohne Schwein'],
  ['ohneLaktose', 'Ohne Laktose'],
  ['ohneGluten', 'Ohne Gluten'],
  ['ohneFructose', 'Ohne Fructose'],
  ['weitere', 'Weitere'],
]
const kopf = spalten.map(([, name]) => name)
const zahlen = (mengen: Mengen) => spalten.map(([feld]) => mengen[feld])
const leer = zaehle([], new Date())
const summe = (liste: Mengen[]) =>
  Object.fromEntries(spalten.map(([feld]) => [feld, liste.reduce((n, mengen) => n + mengen[feld], 0)])) as Mengen

/** Mengen je Mahlzeit, Schicht und Gliederung */
export async function veranstaltungKuechenliste(ctx: Context<{ Variables: AuthorizeResults }>) {
  const { account, actor, query } = ctx.var
  if (!query.veranstaltungId) return ctx.text('Bad Request', 400)
  const { mahlzeiten, orte, schichten, gruppen, weitere } = await ladeVerpflegung(actor, query.veranstaltungId)

  const name = ({ type, date }: (typeof mahlzeiten)[number]) => [dayjs(date).format('DD.MM.YYYY'), MahlzeitTypeMapping[type].human]
  const jeSchicht = mahlzeiten.flatMap((mahlzeit) =>
    [...orte, { id: null, name: 'Ohne Essensort' }].flatMap((ort) =>
      [...schichten.filter(({ type }) => type === mahlzeit.type), null].flatMap((schicht) => {
        const essen = gruppen.filter(
          ({ essensortId, jeMahlzeit }) =>
            essensortId === ort.id && (jeMahlzeit[mahlzeit.id]?.schichtId ?? null) === (schicht?.id ?? null)
        )
        const mengen = summe(essen.map(({ jeMahlzeit }) => jeMahlzeit[mahlzeit.id] ?? leer))
        if (mengen.personen === 0) return []
        const zeit = schicht ? `${schicht.von} bis ${schicht.bis}` : 'Ohne Schicht'
        return [[...name(mahlzeit), ort.name, zeit, ...zahlen(mengen), essen.map(({ name }) => name).join(', ')]]
      })
    )
  )

  return sendWorkbook(ctx, account, 'Kuechenliste', [
    {
      name: 'Nach Mahlzeit',
      kopf: ['Tag', 'Mahlzeit', ...kopf],
      zeilen: mahlzeiten.map((mahlzeit) => [
        ...name(mahlzeit),
        ...zahlen(summe(gruppen.map(({ jeMahlzeit }) => jeMahlzeit[mahlzeit.id] ?? leer))),
      ]),
    },
    { name: 'Nach Schicht', kopf: ['Tag', 'Mahlzeit', 'Essensort', 'Uhrzeit', ...kopf, 'Gliederungen'], zeilen: jeSchicht },
    {
      name: 'Nach Gliederung',
      kopf: ['Gliederung', 'Essensort', ...kopf],
      zeilen: gruppen.map(({ name, essensortId, gesamt }) => [
        name,
        orte.find(({ id }) => id === essensortId)?.name ?? '',
        ...zahlen(gesamt),
      ]),
    },
    {
      name: 'Weitere Unverträglichkeiten',
      kopf: ['Unverträglichkeit', 'Personen'],
      zeilen: weitere.gesamt.map(({ name, personen }) => [name, personen]),
    },
  ])
}
