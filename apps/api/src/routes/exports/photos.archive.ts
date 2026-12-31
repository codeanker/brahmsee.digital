import { dayjs } from '@codeanker/helpers'
import XLSX from '@e965/xlsx'
import type { AnmeldungStatus, Prisma } from '@prisma/client'
import archiver from 'archiver'
import type { Context } from 'hono'
import { stream } from 'hono/streaming'
import mime from 'mime'
import { z } from 'zod'
import prisma from '../../prisma.js'
import { hatRechtFuer } from '../../util/zugriff.js'
import { openFileStream } from '../../services/file/helpers/getFileUrl.js'
import { getSecurityWorksheet } from './helpers/getSecurityWorksheet.js'
import type { AuthorizeResults } from './middleware/authorize.js'

const querySchema = z.object({
  mode: z.enum(['group', 'flat']),
})

function queryAnmeldungen(anmeldungWhere: Prisma.AnmeldungWhereInput, status: AnmeldungStatus = 'BESTAETIGT') {
  return prisma.anmeldung.findMany({
    where: {
      AND: anmeldungWhere,
      status,
      person: {
        photoId: {
          not: null,
        },
      },
    },
    select: {
      id: true,
      unterveranstaltung: {
        select: {
          beschreibung: true,
          veranstaltung: {
            select: {
              name: true,
              beginn: true,
            },
          },
          gliederung: {
            select: {
              name: true,
            },
          },
        },
      },
      person: {
        select: {
          id: true,
          firstname: true,
          lastname: true,
          photo: true,
          birthday: true,
          essgewohnheit: true,
        },
      },
    },
  })
}

function buildSheet(
  anmeldungen: Awaited<ReturnType<typeof queryAnmeldungen>>,
  person: { firstname: string; lastname: string }
) {
  const rows = anmeldungen.map((anmeldung) => {
    const age = dayjs(anmeldung.unterveranstaltung.veranstaltung.beginn).diff(anmeldung.person.birthday, 'years')
    const extension = mime.getExtension(anmeldung.person.photo?.mimetype ?? 'text/plain')
    return {
      Fotomarker: anmeldung.person.photo ? `Fotos/${anmeldung.person.photo.id}.${extension}` : '',
      Altersmarker: age < 16 ? 'U16' : age < 18 ? 'U18' : '',
      Veggiemarker: anmeldung.person.essgewohnheit === 'OMNIVOR' ? '' : 'brocolli.svg',
      Vorname: anmeldung.person.firstname,
      Nachname: anmeldung.person.lastname,
      Gliederung: anmeldung.unterveranstaltung.gliederung.name,
      'Eigener Titel': anmeldung.unterveranstaltung.beschreibung?.substring(0, 30) ?? '',
    }
  })

  const workbook = XLSX.utils.book_new()
  const worksheet = XLSX.utils.json_to_sheet(rows)

  XLSX.utils.book_append_sheet(workbook, worksheet, `Teilnehmendenliste`)

  /** add Security Worksheet */
  const { securityWorksheet, securityWorksheetName } = getSecurityWorksheet({ person }, rows.length)
  XLSX.utils.book_append_sheet(workbook, securityWorksheet, securityWorksheetName)

  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer
}

const baseDirectory = 'Fotos'

export async function veranstaltungPhotoArchive(ctx: Context<{ Variables: AuthorizeResults }>) {
  const { account, actor, query, anmeldungWhere } = ctx.var
  const { mode } = querySchema.parse(ctx.req.query())

  if (mode === 'flat' && !hatRechtFuer(actor, 'exporte.bearbeiten', { veranstaltungId: query.veranstaltungId })) {
    return ctx.text('Forbidden', 403)
  }

  const { fotoAbfragen } = await prisma.veranstaltung.findUniqueOrThrow({
    where: { id: query.veranstaltungId },
    select: { fotoAbfragen: true },
  })
  if (!fotoAbfragen) return ctx.text('Diese Veranstaltung fragt kein Foto ab.', 404)

  const anmeldungen = await queryAnmeldungen(anmeldungWhere, query.status)

  const zip = archiver('zip')

  ctx.status(201)
  ctx.header('Content-Type', 'application/zip')
  ctx.header('Content-Disposition', `attachment; filename="${mode === 'flat' ? 'FotosForAutomation' : 'Fotos'}.zip"`)

  zip.append(`Gesamtzahl Fotos: ${anmeldungen.length}`, { name: `${baseDirectory}/README.txt` })

  return stream(ctx, async (s) => {
    zip.on('data', (chunk) => {
      /* eslint-disable @typescript-eslint/no-floating-promises */
      s.write(chunk)
    })

    for (const { person, unterveranstaltung } of anmeldungen) {
      if (!person.photo) {
        continue
      }

      const stream = await openFileStream(person.photo)

      stream.on('end', () => {
        stream.destroy()
      })

      const directory = `${unterveranstaltung.veranstaltung.name}/${unterveranstaltung.gliederung.name}`
      const basename = mode === 'group' ? `${person.firstname} ${person.lastname}` : person.id
      const extension = mime.getExtension(person.photo.mimetype ?? 'text/plain')

      zip.append(stream, {
        name:
          mode === 'group'
            ? `${baseDirectory}/${directory}/${basename}.${extension}`
            : `Fotos/${person.photo.id}.${extension}`,
        date: person.photo.createdAt,
      })
    }

    if (mode === 'flat') {
      const buffer = buildSheet(anmeldungen, account.person)
      zip.append(buffer, {
        name: 'Datenzusammenführung.xlsx',
      })
    }

    /* eslint-disable @typescript-eslint/no-floating-promises */
    zip.finalize()

    await new Promise<void>((resolve, reject) => {
      zip.on('warning', function (err) {
        if (err.code === 'ENOENT') {
          console.warn(err)
        } else {
          reject(err)
        }
      })

      zip.once('end', () => {
        resolve()
      })
      zip.once('error', (err) => {
        reject(err)
      })
    })
  })
}
