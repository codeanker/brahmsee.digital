import type { Context } from 'hono'

import { ladeTshirts } from '../../services/tshirt/laden.js'
import { rechneBedarf, summe } from '../../services/tshirt/rechnen.js'
import { hatRechtFuer } from '../../util/zugriff.js'
import { sendWorkbook } from './helpers/sendWorkbook.js'
import type { AuthorizeResults } from './middleware/authorize.js'

/** Bestellliste für die Druckerei und die Mengen je Gliederung */
export async function veranstaltungTshirts(ctx: Context<{ Variables: AuthorizeResults }>) {
  const { account, actor, query } = ctx.var
  const { veranstaltungId } = query
  if (!veranstaltungId || !hatRechtFuer(actor, 'tshirts.ansehen', { veranstaltungId })) {
    return ctx.text('Forbidden', 403)
  }
  const tshirts = await ladeTshirts(veranstaltungId)
  if (tshirts === null) return ctx.text('Not Found', 404)
  const { groessen, gruppen } = tshirts
  const bedarf = rechneBedarf(groessen, gruppen)
  const spalte = (feld: 'teilnehmende' | 'crew' | 'reserve' | 'zusammen') =>
    bedarf.reduce((n, zeile) => n + zeile[feld], 0)

  return sendWorkbook(ctx, account, 'T-Shirts', [
    {
      name: 'Bestellung',
      kopf: ['Größe', 'Teilnehmende', 'Crew', 'Reserve', 'Zusammen'],
      breiten: [14, 14, 10, 10, 12],
      zeilen: [
        ...bedarf.map(({ groesse, teilnehmende, crew, reserve, zusammen }) => [
          groesse.name,
          teilnehmende,
          crew,
          reserve,
          zusammen,
        ]),
        ['Zusammen', spalte('teilnehmende'), spalte('crew'), spalte('reserve'), spalte('zusammen')],
      ],
    },
    {
      name: 'Je Gliederung',
      kopf: ['Gliederung', ...groessen.map(({ name }) => name), 'Stück'],
      breiten: [34, ...groessen.map(() => 9), 9],
      zeilen: gruppen.map(({ name, mengen }) => [name, ...groessen.map(({ id }) => mengen[id] ?? 0), summe(mengen)]),
    },
  ])
}
