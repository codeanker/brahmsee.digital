import { createPublicKey, verify } from 'node:crypto'
import { stream } from 'hono/streaming'
import { Readable } from 'node:stream'
import z from 'zod'

import config from '../../config.js'
import { logger } from '../../logger.js'
import prisma from '../../prisma.js'
import { bildtypen } from '../../services/email/einstellungen.js'
import { fehlertext } from '../../services/email/versand.js'
import { openFileStream } from '../../services/file/helpers/getFileUrl.js'
import { makeApp } from '../../util/make-app.js'

const mailRouter = makeApp()

/** Bilder in E-Mails. Postfächer rufen sie ohne Login ab, deshalb gibt es hier nur, was dafür hochgeladen wurde. */
mailRouter.get('/bild/:id', async (ctx) => {
  const id = z.string().uuid().safeParse(ctx.req.param('id'))
  const bild = id.success
    ? await prisma.mailbild.findUnique({ where: { id: id.data }, select: { file: true } })
    : null
  const mimetype = bild?.file.mimetype
  if (!bild?.file.uploaded || !mimetype || !bildtypen.includes(mimetype)) return ctx.text('Not Found', 404)
  const datei = await openFileStream(bild.file)
  ctx.header('Content-Type', mimetype)
  ctx.header('Cache-Control', 'public, max-age=31536000, immutable')
  return stream(ctx, async (s) => {
    await s.pipe(Readable.toWeb(datei))
  })
})

const meldungen = z.array(
  z.object({
    event: z.string(),
    empfaengerId: z.string().uuid().optional().catch(undefined),
    reason: z.string().optional().catch(undefined),
    status: z.string().optional().catch(undefined),
  })
)

/** SendGrid unterschreibt Zeitstempel und Inhalt mit ECDSA */
export function istEcht(schluessel: string, unterschrift: string, zeitstempel: string, inhalt: string) {
  try {
    const key = createPublicKey({ key: Buffer.from(schluessel, 'base64'), format: 'der', type: 'spki' })
    return verify('sha256', Buffer.from(zeitstempel + inhalt), key, Buffer.from(unterschrift, 'base64'))
  } catch {
    return false
  }
}

const FRISCH = 60 * 60

/** Meldungen von SendGrid, ob eine E-Mail angekommen ist. Ohne Schlüssel in der Konfiguration ist der Weg zu. */
mailRouter.post('/zustellung', async (ctx) => {
  const { webhookKey } = config.mail
  if (webhookKey === '') return ctx.text('Not Found', 404)
  const zeitstempel = ctx.req.header('X-Twilio-Email-Event-Webhook-Timestamp') ?? ''
  const unterschrift = ctx.req.header('X-Twilio-Email-Event-Webhook-Signature') ?? ''
  const inhalt = await ctx.req.text()
  const alter = Math.abs(Date.now() / 1000 - Number(zeitstempel))
  if (!(alter < FRISCH) || !istEcht(webhookKey, unterschrift, zeitstempel, inhalt)) return ctx.text('Forbidden', 403)

  let daten: unknown
  try {
    daten = JSON.parse(inhalt)
  } catch {
    return ctx.text('Bad Request', 400)
  }
  const ergebnis = meldungen.safeParse(daten)
  if (!ergebnis.success) return ctx.text('Bad Request', 400)
  for (const { event, empfaengerId, reason = '', status = '' } of ergebnis.data) {
    if (empfaengerId === undefined) continue
    const zugestellt = event === 'delivered'
    if (!zugestellt && event !== 'bounce' && event !== 'dropped') continue
    await prisma.rundmailEmpfaenger.updateMany({
      where: { id: empfaengerId, stand: { in: zugestellt ? ['IN_ARBEIT', 'GESENDET'] : ['IN_ARBEIT', 'GESENDET', 'ZUGESTELLT'] } },
      data: {
        stand: zugestellt ? 'ZUGESTELLT' : 'FEHLGESCHLAGEN',
        grund: zugestellt ? null : fehlertext(`${status} ${reason}`),
        standSeit: new Date(),
      },
    })
  }
  logger.info(`${ergebnis.data.length} Meldungen zur Zustellung verarbeitet`)
  return ctx.body(null, 204)
})

export { mailRouter }
