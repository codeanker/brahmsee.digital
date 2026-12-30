import type { Context } from 'hono'

import { ladePlan } from '../../services/unterbringung/plan.js'
import { hatRechtFuer } from '../../util/zugriff.js'
import { sendWorkbook } from './helpers/sendWorkbook.js'
import type { AuthorizeResults } from './middleware/authorize.js'

/** Alle Räume mit ihrer Belegung. Dafür braucht es eine Rolle für die ganze Veranstaltung. */
export async function veranstaltungBelegungsplan(ctx: Context<{ Variables: AuthorizeResults }>) {
  const { account, actor, query } = ctx.var
  const { veranstaltungId } = query
  if (!veranstaltungId || !hatRechtFuer(actor, 'unterbringung.ansehen', { veranstaltungId })) {
    return ctx.text('Forbidden', 403)
  }
  const { unterkuenfte, gruppen } = await ladePlan(veranstaltungId)
  const namen = new Map(gruppen.map(({ id, name }) => [id, name]))

  const raeume = unterkuenfte.flatMap((unterkunft) =>
    unterkunft.raeume.flatMap((raum) => {
      const belegt = raum.belegungen.reduce((n, b) => n + b.weiblich + b.maennlich + b.divers, 0)
      const vorn = [unterkunft.name, raum.name, raum.zelt?.typ ?? '', raum.plaetze]
      const hinten = [raum.reserviertFuer ? 0 : raum.plaetze - belegt, raum.bemerkung ?? '']
      if (raum.belegungen.length === 0) {
        return [[...vorn, raum.reserviertFuer ? `Reserviert: ${raum.reserviertFuer}` : '', 0, 0, 0, ...hinten]]
      }
      return raum.belegungen.map((b) => [
        ...vorn,
        namen.get(b.unterveranstaltungId) ?? '',
        b.weiblich,
        b.maennlich,
        b.divers,
        ...hinten,
      ])
    })
  )
  const verteilung = gruppen.map(({ id, name, weiblich, maennlich, divers }) => {
    const belegungen = unterkuenfte.flatMap((unterkunft) =>
      unterkunft.raeume.flatMap(({ belegungen }) =>
        belegungen.filter((b) => b.unterveranstaltungId === id).map((b) => ({ ...b, unterkunft: unterkunft.name }))
      )
    )
    const verteilt = belegungen.reduce((n, b) => n + b.weiblich + b.maennlich + b.divers, 0)
    const personen = weiblich + maennlich + divers
    const wo = Array.from(new Set(belegungen.map(({ unterkunft }) => unterkunft))).join(', ')
    return [name, weiblich, maennlich, divers, personen, verteilt, personen - verteilt, wo]
  })

  return sendWorkbook(ctx, account, 'Belegungsplan', [
    {
      name: 'Zimmer und Zelte',
      kopf: ['Unterkunft', 'Raum', 'Zelttyp', 'Plätze', 'Belegt von', 'Weiblich', 'Männlich', 'Divers', 'Frei', 'Bemerkung'],
      breiten: [24, 16, 10, 8, 34, 10, 10, 8, 8, 30],
      zeilen: raeume,
    },
    {
      name: 'Gliederungen',
      kopf: ['Gliederung', 'Weiblich', 'Männlich', 'Divers', 'Personen', 'Verteilt', 'Offen', 'Unterkunft'],
      breiten: [34, 10, 10, 8, 10, 10, 8, 40],
      zeilen: verteilung,
    },
  ])
}
