import { dayjs } from '@codeanker/helpers'
import type { Context } from 'hono'

import { ladeEinsaetze } from '../../services/zelt/einsaetze.js'
import { sendWorkbook } from './helpers/sendWorkbook.js'
import type { AuthorizeAccountResults } from './middleware/authorize.js'

/** Welche Veranstaltung wie viele Zelte braucht und wie viele davon im selben Zeitraum verfügbar sind */
export async function zelteinsaetzeSheet(ctx: Context<{ Variables: AuthorizeAccountResults }>) {
  const { typen, einsaetze } = await ladeEinsaetze()
  return sendWorkbook(ctx, ctx.var.account, 'Zelteinsaetze', [
    {
      name: 'Einsätze',
      kopf: [
        'Veranstaltung',
        'Beginn',
        'Ende',
        ...typen.flatMap(({ name }) => [name, `${name} verfügbar`]),
        'Zelte',
        'Plätze',
      ],
      breiten: [30, 12, 12],
      zeilen: einsaetze.map(({ name, beginn, ende, zelte, anzahl, plaetze }) => [
        name,
        dayjs(beginn).format('DD.MM.YYYY'),
        dayjs(ende).format('DD.MM.YYYY'),
        ...typen.flatMap(({ id }) => [zelte[id]!.gebraucht, zelte[id]!.verfuegbar]),
        anzahl,
        plaetze,
      ]),
    },
  ])
}
