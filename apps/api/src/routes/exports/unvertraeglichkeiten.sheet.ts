import type { Context } from 'hono'

import { ladeVerpflegung } from '../../services/verpflegung/laden.js'
import { filtereUnvertraeglich, leseUnvertraeglichFilter } from '../../services/verpflegung/unvertraeglich.js'
import { EssgewohnheitMapping, NahrungsmittelIntoleranzMapping } from '../../types/enums/mappings/index.js'
import { sendWorkbook } from './helpers/sendWorkbook.js'
import type { AuthorizeResults } from './middleware/authorize.js'

/** Wer was nicht verträgt, mit demselben Filter wie auf der Seite. Ohne Recht auf Gesundheitsangaben gibt es keine Datei. */
export async function veranstaltungUnvertraeglichkeiten(ctx: Context<{ Variables: AuthorizeResults }>) {
  const { account, actor, query } = ctx.var
  if (!query.veranstaltungId) return ctx.text('Bad Request', 400)
  const { betroffene, namenSichtbar, orte } = await ladeVerpflegung(actor, query.veranstaltungId)
  if (!namenSichtbar) return ctx.text('Forbidden', 403)

  return sendWorkbook(ctx, account, 'Unvertraeglichkeiten', [
    {
      name: 'Unverträglichkeiten',
      kopf: ['Name', 'Alter', 'Gliederung', 'Ernährung', 'Unverträglichkeit', 'Hinweis', 'Essensort'],
      breiten: [28, 8, 28, 14, 40, 50, 24],
      zeilen: filtereUnvertraeglich(betroffene, leseUnvertraeglichFilter(ctx.req.query())).map((person) => [
        person.name,
        person.alter,
        person.gruppe,
        EssgewohnheitMapping[person.essgewohnheit].human,
        [...person.arten.map((art) => NahrungsmittelIntoleranzMapping[art].human), ...person.weitere].join(', '),
        person.hinweis,
        orte.find(({ id }) => id === person.essensortId)?.name ?? '',
      ]),
    },
  ])
}
