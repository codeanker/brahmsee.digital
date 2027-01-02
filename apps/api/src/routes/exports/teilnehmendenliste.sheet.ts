import XLSX from '@e965/xlsx'
import dayjs from 'dayjs'
import type { Context } from 'hono'
import { AnmeldungStatusMapping, GenderMapping } from '../../client.js'
import prisma from '../../prisma.js'
import { sichtbareAngaben, verdeckeAngaben } from '../../util/angaben.js'
import { getSecurityWorksheet } from './helpers/getSecurityWorksheet.js'
import type { AuthorizeResults } from './middleware/authorize.js'

export async function veranstaltungTeilnehmendenliste(ctx: Context<{ Variables: AuthorizeResults }>) {
  const { account, actor, query, anmeldungWhere } = ctx.var

  const anmeldungenList = await prisma.anmeldung.findMany({
    where: {
      AND: anmeldungWhere,
      status: query.status,
    },
    select: {
      id: true,
      person: {
        select: {
          id: true,
          gender: true,
          firstname: true,
          lastname: true,
          birthday: true,
          email: true,
          telefon: true,
          photoId: true,
          photo: {
            select: {
              id: true,
              mimetype: true,
            },
          },
          essgewohnheit: true,
          address: {
            select: {
              zip: true,
              city: true,
              street: true,
            },
          },
          notfallkontakte: {
            select: {
              firstname: true,
              lastname: true,
              telefon: true,
              istErziehungsberechtigt: true,
            },
          },
        },
      },
      createdAt: true,
      tshirtBestellt: true,
      tshirtGroesse: { select: { name: true } },
      status: true,
      unterveranstaltung: {
        select: {
          beschreibung: true,
          type: true,
          veranstaltungId: true,
          gliederung: {
            select: {
              id: true,
              name: true,
            },
          },
          veranstaltung: {
            select: {
              name: true,
              fotoAbfragen: true,
              meldeschluss: true,
              beginn: true,
            },
          },
        },
      },
      customFieldValues: {
        select: {
          field: {
            select: {
              id: true,
              name: true,
            },
          },
          value: true,
        },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
  })

  const rows = anmeldungenList.map((zeile) => {
    const { veranstaltungId, gliederung } = zeile.unterveranstaltung
    const sichtbar = sichtbareAngaben(actor, { veranstaltungId, gliederungId: gliederung.id })
    const anmeldung = { ...zeile, person: verdeckeAngaben(zeile.person, sichtbar) }

    const customFields = anmeldung.customFieldValues
      .map((customField) => {
        return {
          [customField.field.name]: Array.isArray(customField.value) ? customField.value.join(', ') : customField.value,
        }
      })
      .reduce((acc, cur) => ({ ...acc, ...cur }), {})

    const age = dayjs(anmeldung.unterveranstaltung.veranstaltung.beginn).diff(anmeldung.person.birthday, 'years')

    return {
      '#': anmeldung.id,

      Veranstaltung: anmeldung.unterveranstaltung.veranstaltung.name,
      Ausschreibung: anmeldung.unterveranstaltung.gliederung.name,
      'Art der Ausschreibung': anmeldung.unterveranstaltung.type,

      Status: AnmeldungStatusMapping[anmeldung.status].human,
      Anmeldedatum: anmeldung.createdAt,
      ...(anmeldung.unterveranstaltung.veranstaltung.fotoAbfragen && { 'Foto ID': anmeldung.person.photoId ?? '' }),

      Geschlecht: anmeldung.person.gender ? GenderMapping[anmeldung.person.gender].human : '',
      Vorname: anmeldung.person.firstname,
      Nachname: anmeldung.person.lastname,
      Geburtstag: anmeldung.person.birthday,
      'Alter zu Beginn': age,
      Email: anmeldung.person.email,
      Telefon: anmeldung.person.telefon,
      Essgewohnheit: anmeldung.person.essgewohnheit,

      PLZ: anmeldung.person.address?.zip ?? '',
      Stadt: anmeldung.person.address?.city ?? '',
      Straße: anmeldung.person.address?.street ?? '',

      ...(anmeldung.tshirtBestellt && { 'T-Shirt': anmeldung.tshirtGroesse?.name ?? 'Größe fehlt' }),

      ...customFields,

      ...anmeldung.person.notfallkontakte
        .map((kontakt, index) => ({
          [`NF ${index + 1} Vorname`]: kontakt.firstname,
          [`NF ${index + 1} Nachname`]: kontakt.lastname,
          [`NF ${index + 1} Telefon`]: kontakt.telefon,
          [`NF ${index + 1} Erziehungsberechtigt?`]: kontakt.istErziehungsberechtigt ? 'Ja' : '',
        }))
        .reduce<Record<string, string>>((a, b) => ({ ...a, ...b }), {}),
    }
  })
  const workbook = XLSX.utils.book_new()
  const worksheet = XLSX.utils.json_to_sheet(rows)

  XLSX.utils.book_append_sheet(workbook, worksheet, `Teilnehmendenliste`)

  /** add Security Worksheet */
  const { securityWorksheet, securityWorksheetName } = getSecurityWorksheet(account, rows.length)
  XLSX.utils.book_append_sheet(workbook, securityWorksheet, securityWorksheetName)

  const filename = `${dayjs().format('YYYYMMDD-hhmm')}-Teilnehmendenliste.xlsx`
  const buf = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as ArrayBuffer

  ctx.header('Content-Disposition', `attachment; filename="${filename}"`)
  ctx.header('Content-Type', 'application/vnd.ms-excel')
  return ctx.body(buf, 201)
}
