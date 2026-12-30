import XLSX from '@e965/xlsx'
import dayjs from 'dayjs'
import type { Context } from 'hono'

import { getSecurityWorksheet } from './getSecurityWorksheet.js'
import { getWorkbookDefaultProps } from './getWorkbookDefaultProps.js'

type Zeile = (string | number | null)[]
export type Blatt = { name: string; kopf: string[]; zeilen: Zeile[]; breiten?: number[] }
export type Account = Parameters<typeof getSecurityWorksheet>[0] & Parameters<typeof getWorkbookDefaultProps>[0]

/** Excel-Datei mit einem Blatt je Tabelle und dem Blatt zur Vertraulichkeit */
export function alsWorkbook(account: Account, titel: string, blaetter: Blatt[]) {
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
  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer
}

export function sendWorkbook(ctx: Context, account: Account, titel: string, blaetter: Blatt[]) {
  ctx.header('Content-Disposition', `attachment; filename="${dayjs().format('YYYYMMDD-HHmm')}-${titel}.xlsx"`)
  ctx.header('Content-Type', 'application/vnd.ms-excel')
  return ctx.body(new Uint8Array(alsWorkbook(account, titel, blaetter)), 201)
}
