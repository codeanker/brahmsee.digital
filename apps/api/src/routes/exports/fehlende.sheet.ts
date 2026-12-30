import XLSX from '@e965/xlsx'
import { AnmeldungStatus } from '@prisma/client'
import dayjs from 'dayjs'
import type { Context } from 'hono'
import prisma from '../../prisma.js'
import { sichtbareAngaben, verdeckeAngaben } from '../../util/angaben.js'
import { getSecurityWorksheet } from './helpers/getSecurityWorksheet.js'
import { getWorkbookDefaultProps } from './helpers/getWorkbookDefaultProps.js'
import type { AuthorizeResults } from './middleware/authorize.js'

/** Bestätigte Personen, die vor Ort noch nicht abgehakt sind */
export async function veranstaltungFehlende(ctx: Context<{ Variables: AuthorizeResults }>) {
  const { account, actor, anmeldungWhere } = ctx.var

  const anmeldungen = await prisma.anmeldung.findMany({
    where: {
      AND: [anmeldungWhere, { OR: [{ anwesenheit: { is: null } }, { anwesenheit: { daSeit: null } }] }],
      status: AnmeldungStatus.BESTAETIGT,
    },
    orderBy: [{ unterveranstaltung: { gliederung: { name: 'asc' } } }, { person: { lastname: 'asc' } }],
    select: {
      anwesenheit: { select: { kommtGegen: true } },
      unterveranstaltung: { select: { type: true, veranstaltungId: true, gliederung: { select: { id: true, name: true } } } },
      person: {
        select: {
          firstname: true,
          lastname: true,
          birthday: true,
          telefon: true,
          notfallkontakte: {
            orderBy: [{ istErziehungsberechtigt: 'desc' }, { id: 'asc' }],
            select: { firstname: true, lastname: true, telefon: true },
          },
        },
      },
    },
  })

  const rows = anmeldungen.map(({ anwesenheit, unterveranstaltung, ...anmeldung }) => {
    const { veranstaltungId, gliederung } = unterveranstaltung
    const person = verdeckeAngaben(
      anmeldung.person,
      sichtbareAngaben(actor, { veranstaltungId, gliederungId: gliederung.id })
    )
    return {
    Gliederung: unterveranstaltung.type === 'CREW' ? 'CREW' : unterveranstaltung.gliederung.name,
    Vorname: person.firstname,
    Name: person.lastname,
    Geburtsdatum: person.birthday ? dayjs(person.birthday).format('DD.MM.YYYY') : '',
    'Kommt gegen': anwesenheit?.kommtGegen ?? '',
    Telefon: person.telefon,
    Notfallkontakte: person.notfallkontakte.map((k) => `${k.firstname} ${k.lastname}: ${k.telefon}`).join(', '),
    }
  })

  const workbook = XLSX.utils.book_new()
  workbook.Props = { Title: 'Fehlende', Subject: 'Noch nicht abgehakte Personen', ...getWorkbookDefaultProps(account) }

  const worksheet = XLSX.utils.json_to_sheet(rows)
  worksheet['!cols'] = [25, 15, 15, 12, 12, 18, 50].map((wch) => ({ wch }))
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Fehlende')

  const { securityWorksheet, securityWorksheetName } = getSecurityWorksheet(account, rows.length)
  XLSX.utils.book_append_sheet(workbook, securityWorksheet, securityWorksheetName)

  const filename = `${dayjs().format('YYYYMMDD-HHmm')}-Fehlende.xlsx`
  const buf = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as ArrayBuffer

  ctx.header('Content-Disposition', `attachment; filename="${filename}"`)
  ctx.header('Content-Type', 'application/vnd.ms-excel')
  return ctx.body(buf, 200)
}
