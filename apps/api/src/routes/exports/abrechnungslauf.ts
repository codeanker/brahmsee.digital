import archiver from 'archiver'
import type { Context } from 'hono'
import { z } from 'zod'

import { dayjs } from '@codeanker/helpers'

import prisma from '../../prisma.js'
import { alsCsv, rechnungszeilen } from '../../services/abrechnung/export.js'
import { zusammen } from '../../services/abrechnung/rechnen.js'
import { laufAenderungNamen } from '../../services/abrechnung/namen.js'
import { hatRechtFuer } from '../../util/zugriff.js'
import { alsWorkbook } from './helpers/sendWorkbook.js'
import type { AuthorizeResults } from './middleware/authorize.js'

type Ctx = Context<{ Variables: AuthorizeResults }>

/** Der festgeschriebene Lauf aus der Adresse. Einen Entwurf gibt es nicht als Datei, seine Beträge ändern sich noch. */
async function ladeLauf(ctx: Ctx) {
  const { actor, query } = ctx.var
  const id = z.string().uuid().safeParse(ctx.req.query('lauf'))
  const { veranstaltungId } = query
  if (!id.success || !veranstaltungId) return { fehler: ctx.text('Bad Request', 400) } as const
  if (!hatRechtFuer(actor, 'finanzen.ansehen', { veranstaltungId })) return { fehler: ctx.text('Forbidden', 403) } as const
  const lauf = await prisma.abrechnungslauf.findFirst({
    where: { id: id.data, veranstaltungId, stand: 'FESTGESCHRIEBEN' },
    include: { positionen: { orderBy: { id: 'asc' } }, veranstaltung: { select: { name: true } } },
  })
  if (lauf === null) return { fehler: ctx.text('Not Found', 404) } as const
  return { lauf } as const
}

/** Datei für das Rechnungsprogramm. Merkt sich, wann der Lauf zuletzt heruntergeladen wurde. */
export async function abrechnungslaufCsv(ctx: Ctx) {
  const { lauf, fehler } = await ladeLauf(ctx)
  if (fehler) return fehler
  await prisma.abrechnungslauf.update({ where: { id: lauf.id }, data: { exportiertAm: new Date() } })
  ctx.header('Content-Disposition', `attachment; filename="Rechnungsimport-Lauf-${lauf.nummer}.csv"`)
  ctx.header('Content-Type', 'text/csv; charset=utf-8')
  return ctx.body(alsCsv(rechnungszeilen(lauf, lauf.veranstaltung.name, lauf.positionen)), 201)
}

const euro = (cent: number) => cent / 100

/** Je Gliederung eine Excel-Datei mit den Namen, die zu ihrer Rechnung gehören */
export async function abrechnungslaufNamenslisten(ctx: Ctx) {
  const { lauf, fehler } = await ladeLauf(ctx)
  if (fehler) return fehler
  const gliederungen = new Map<string, typeof lauf.positionen>()
  for (const position of lauf.positionen) {
    gliederungen.set(position.gliederungEdv, [...(gliederungen.get(position.gliederungEdv) ?? []), position])
  }

  const zip = archiver('zip')
  const teile: Buffer[] = []
  zip.on('data', (teil: Buffer) => teile.push(teil))
  for (const [edv, positionen] of gliederungen) {
    const name = positionen[0]!.gliederungName
    const datei = alsWorkbook(ctx.var.account, name, [
      {
        name: 'Namen',
        kopf: ['Name', 'Änderung', 'Datum', 'Regel', 'Beitrag', 'Storno', 'T-Shirt', 'Zusammen', 'Begründung'],
        breiten: [28, 14, 12, 22, 10, 10, 10, 12, 40],
        zeilen: [
          ...positionen.map((position) => [
            position.person,
            laufAenderungNamen[position.art],
            dayjs(position.datum).format('DD.MM.YYYY'),
            position.regel,
            euro(position.beitrag),
            euro(position.storno),
            euro(position.tshirt),
            euro(zusammen(position)),
            position.begruendung,
          ]),
          ['Summe', '', '', '', null, null, null, euro(positionen.reduce((n, position) => n + zusammen(position), 0)), ''],
        ],
      },
    ])
    // Namen von Gliederungen können Zeichen enthalten, die in Dateinamen nicht erlaubt sind
    zip.append(datei, { name: `${edv} ${name}`.replace(/[^\p{L}\p{N} ._-]/gu, '-') + '.xlsx' })
  }
  await zip.finalize()
  ctx.header('Content-Disposition', `attachment; filename="Namenslisten-Lauf-${lauf.nummer}.zip"`)
  ctx.header('Content-Type', 'application/zip')
  return ctx.body(new Uint8Array(Buffer.concat(teile)), 201)
}
