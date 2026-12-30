import { crc32, deflateSync } from 'node:zlib'

export type Farbe = [number, number, number]

function chunk(type: string, data: Buffer) {
  const inhalt = Buffer.concat([Buffer.from(type), data])
  const laenge = Buffer.alloc(4)
  laenge.writeUInt32BE(data.length)
  const pruefsumme = Buffer.alloc(4)
  pruefsumme.writeUInt32BE(crc32(inhalt))
  return Buffer.concat([laenge, inhalt, pruefsumme])
}

/** Bild aus Farben je Bildpunkt, ohne eine Bibliothek zum Zeichnen */
export function alsPng(breite: number, hoehe: number, farbe: (x: number, y: number) => Farbe): Buffer {
  const zeilen = Array.from({ length: hoehe }, (_, y) =>
    Buffer.from([0, ...Array.from({ length: breite }, (_, x) => farbe(x, y)).flat()])
  )
  const kopf = Buffer.alloc(13)
  kopf.writeUInt32BE(breite, 0)
  kopf.writeUInt32BE(hoehe, 4)
  kopf.set([8, 2, 0, 0, 0], 8)
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', kopf),
    chunk('IDAT', deflateSync(Buffer.concat(zeilen))),
    chunk('IEND', Buffer.alloc(0)),
  ])
}
