import { PrismaClient } from '@prisma/client'
import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { crc32, deflateSync } from 'node:zlib'

import { uploadDir } from '../../src/services/file/helpers/getFileUrl.js'

import { testLogins, veranstaltungsname } from './daten.js'
import type { Seeder } from './index.js'

type Farbe = [number, number, number]

const farben: [hintergrund: Farbe, pullover: Farbe][] = [
  [[219, 234, 254], [29, 78, 216]],
  [[254, 243, 199], [180, 83, 9]],
  [[220, 252, 231], [21, 128, 61]],
  [[252, 231, 243], [190, 24, 93]],
  [[237, 233, 254], [109, 40, 217]],
]
const haut: Farbe[] = [
  [245, 208, 176],
  [214, 162, 120],
  [141, 92, 60],
]

const groesse = 128

function chunk(type: string, data: Buffer) {
  const inhalt = Buffer.concat([Buffer.from(type), data])
  const laenge = Buffer.alloc(4)
  laenge.writeUInt32BE(data.length)
  const pruefsumme = Buffer.alloc(4)
  pruefsumme.writeUInt32BE(crc32(inhalt))
  return Buffer.concat([laenge, inhalt, pruefsumme])
}

/** Gezeichnete Figur statt eines echten Fotos */
function zeichnePortrait(index: number): Buffer {
  const [hintergrund, pullover] = farben[index % farben.length]!
  const gesicht = haut[index % haut.length]!
  const im = (x: number, y: number, mx: number, my: number, rx: number, ry: number) =>
    ((x - mx) / rx) ** 2 + ((y - my) / ry) ** 2 <= 1

  const zeilen = Array.from({ length: groesse }, (_, y) => {
    const pixel = Array.from({ length: groesse }, (_, x) => {
      if (im(x, y, 64, 54, 23, 28)) return gesicht
      return im(x, y, 64, 134, 48, 46) ? pullover : hintergrund
    })
    return Buffer.from([0, ...pixel.flat()])
  })

  const kopf = Buffer.alloc(13)
  kopf.writeUInt32BE(groesse, 0)
  kopf.writeUInt32BE(groesse, 4)
  kopf.set([8, 2, 0, 0, 0], 8)
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', kopf),
    chunk('IDAT', deflateSync(Buffer.concat(zeilen))),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

/** Etwa vier von fünf Personen haben ein Foto, die Testfamilie noch keins */
const createFotos: Seeder = async (prisma: PrismaClient) => {
  const personen = await prisma.person.findMany({
    where: {
      email: { not: testLogins.teilnehmer.email },
      anmeldungen: { some: { unterveranstaltung: { veranstaltung: { name: veranstaltungsname } } } },
    },
    orderBy: { id: 'asc' },
    select: { id: true, photoId: true },
  })
  if (personen.some(({ photoId }) => photoId !== null)) return

  await mkdir(uploadDir, { recursive: true })
  for (const [index, { id }] of personen.entries()) {
    if (index % 5 === 0) continue
    const [key, bild] = [randomUUID(), zeichnePortrait(index)]
    await writeFile(join(uploadDir, key), bild)
    await prisma.person.update({
      where: { id },
      data: {
        photo: {
          create: {
            provider: 'LOCAL',
            key,
            filename: 'foto.png',
            mimetype: 'image/png',
            size: bild.length,
            uploaded: true,
            uploadedAt: new Date(),
          },
        },
      },
    })
  }
}

export default createFotos
