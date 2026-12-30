import XLSX from '@e965/xlsx'
import dayjs from 'dayjs'
import type { Context } from 'hono'

import { getSecurityWorksheet } from './getSecurityWorksheet.js'
import { getWorkbookDefaultProps } from './getWorkbookDefaultProps.js'

type Zeile = (string | number | null)[]
type Blatt = { name: string; kopf: string[]; zeilen: Zeile[]; breiten?: number[] }
type Account = Parameters<typeof getSecurityWorksheet>[0] & Parameters<typeof getWorkbookDefaultProps>[0]

/** Schickt eine Excel-Datei mit einem Blatt je Tabelle und dem Blatt zur Vertraulichkeit */
export function sendWorkbook(ctx: Context, account: Account, titel: string, blaetter: Blatt[]) {
  const workbook = XLSX.utils.book_new()
  workbook.Props = { Title: titel, ...getWorkbookDefaultProps(account) }
  for (const { name, kopf, zeilen, breiten } of blaetter) {
    const worksheet = XLSX.utils.aoa_to_sheet([kopf, ...zeilen])
    worksheet['!cols'] = kopf.map((text, i) => ({ wch: breiten?.[i] ?? Math.max(10, text.length + 2) }))
    XLSX.utils.book_append_sheet(workbook, worksheet, name)
  }
  const anzahl = blaetter.reduce((summe, { zeilen }) => summe + zeilen.length, 0)
  const { securityWorksheet, securityWorksheetName } = getSecurityWorksheet(account, anzahl)
  XLSX.utils.book_append_sheet(workbook, securityWorksheet, securityWorksheetName)

  ctx.header('Content-Disposition', `attachment; filename="${dayjs().format('YYYYMMDD-HHmm')}-${titel}.xlsx"`)
  ctx.header('Content-Type', 'application/vnd.ms-excel')
  return ctx.body(XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as ArrayBuffer, 201)
}
