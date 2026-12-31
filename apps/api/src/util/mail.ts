import { readFile } from 'fs/promises'
import { join } from 'path'
import { fileURLToPath } from 'url'

import sgMail from '@sendgrid/mail'
import { getProperty } from 'dot-prop'
import Handlebars from 'handlebars'
import mjml2html from 'mjml'

import config from '.././config.js'
import { logger } from '../logger.js'

import logActivity from './activity.js'

sgMail.setApiKey(config.mail.sendgridApiKey)

type Variables = Record<string, unknown> & {
  name: string
  gliederung?: string
  veranstaltung: string
  hostname: string
}

/** Rahmen einer E-Mail: Kopf, Titelbild, Gruß und Fußzeile */
export type Mailrahmen = {
  /** Text rechts im Kopf */
  kopf: string
  farbe: string
  logo: string
  /** Leer heißt ohne Bild */
  titelbild: string
  gruss: string[]
  fussName: string
  /** Warum die Person die E-Mail bekommt */
  grund: string
  /** Steht im Postfach neben dem Betreff */
  vorschautext: string
  /** Betreff als Überschrift und „Moin …“ davor */
  mitAnrede: boolean
}

export const mailBild = (name: string) => `${config.clientUrl}/img/mail/${name}`

export const standardRahmen: Omit<Mailrahmen, 'kopf'> = {
  farbe: '#15803d',
  logo: mailBild('logo.png'),
  titelbild: '',
  gruss: ['Viele Grüße', 'Dein Orga-Team'],
  fussName: 'DLRG-Jugend Schleswig-Holstein',
  grund: '',
  vorschautext: '',
  mitAnrede: true,
}

type EMailParams = {
  to: string | string[]
  subject: string
  categories: string[]
  attachments?: {
    content: string | Buffer
    filename: string
    type: string
  }[]
  /** Die E-Mail enthält einen Code oder Link für den Login. Er steht dann nicht in der Aktivität. */
  vertraulich?: boolean
  template: string
  variables: Variables
  /** Ohne Angabe gilt das Aussehen der Plattform */
  rahmen?: Partial<Mailrahmen>
  /** Name im Absender */
  von?: string
  /** Fassung ohne Gestaltung */
  text?: string
}

type EMail = {
  from: { email: string; name: string }
  to: string[]
  replyTo?: string
  subject: string
  html: string
  text?: string
  categories: string[]
  attachments: {
    content: string
    filename: string
    type: string
  }[]
  /** Kommt in den Meldungen des Versanddienstes zurück */
  customArgs?: Record<string, string>
}

export const ABSENDER = 'noreply@brahmsee.digital'

/**
 * Reads an email template file from the template directory.
 * @param name - The name of the template file (without .mjml extension)
 * @returns An object containing the absolute path and contents of the template
 * @internal
 */
async function readTemplate(name: string) {
  const abs = `${join(templateDirectory, name)}.mjml`
  const buffer = await readFile(abs)
  const contents = buffer.toString('utf8')

  return { abs, contents }
}

Handlebars.registerHelper('year', () => new Date().getFullYear())
Handlebars.registerHelper('config', (key) => getProperty(config, key))
Handlebars.registerHelper('url', (path) => `${config.clientUrl}/${path}`)

const templateDirectory = fileURLToPath(new URL('../../email', import.meta.url))
const { contents: layout } = await readTemplate('_layout')
Handlebars.registerPartial('layout', layout)

/**
 * Compiles an email template using Handlebars and MJML.
 * The pipeline consists of:
 * - Using Handlebars as a templating engine for variable support
 * - Using MJML to generate the raw HTML code for the email
 * @param templateName - The name of the template to compile
 * @param variables - The variables to inject into the template
 * @param rahmen - Header, colours and footer, defaults to the look of the platform
 * @returns The compiled HTML string, or null if compilation fails
 * @internal
 */
async function compile(
  templateName: string,
  variables: Variables,
  rahmen: Partial<Mailrahmen> = {}
): Promise<string | null> {
  const { abs, contents } = await readTemplate(templateName)
  const template = Handlebars.compile(contents, {
    strict: true,
  })
  const mjml = template({ ...variables, aussehen: { ...standardRahmen, kopf: variables.veranstaltung, ...rahmen } })
  const result = mjml2html(mjml, {
    filePath: abs,
  })

  const { errors, html } = result

  if (errors.length > 0) {
    logger.error('Failed compiling mjml email template!', { errors })
    return null
  }

  return html
}

/** HTML einer E-Mail, ohne sie zu verschicken */
export const mailVorschau = compile

const nurLokal = ['', 'development', 'test']

/** In Entwicklung und Tests verlässt nie eine E-Mail den Rechner, auch nicht mit eingetragenem Schlüssel */
export const versandAktiv = () =>
  config.mail.sendMails === 'true' && config.mail.sendgridApiKey !== '' && !nurLokal.includes(process.env.NODE_ENV ?? '')

const betreffZusatz = () => (process.env.NODE_ENV === 'production' ? '' : ` [${process.env.NODE_ENV}]`)

/** Übergibt eine fertige E-Mail an den Versanddienst und wirft, wenn er sie nicht annimmt */
export async function versende(mail: EMail) {
  const fertig = {
    ...mail,
    subject: `${mail.subject}${betreffZusatz()}`,
    html: encodeHtmlEntries(mail.html),
    categories: [process.env.NODE_ENV ?? '', process.env.VERSION ?? '', ...mail.categories],
  }
  if (versandAktiv()) {
    await sgMail.sendMultiple(fertig)
  } else {
    logger.info(`E-Mail nicht verschickt (${process.env.NODE_ENV}): "${mail.subject}" an ${mail.to.join(', ')}`)
  }
}

/**
 * Sends an email using SendGrid with template compilation support.
 * This function compiles MJML templates with Handlebars, logs the activity,
 * and sends the email via SendGrid (or logs it in development mode).
 * @param mailParams - The email parameters
 * @param mailParams.to - Recipient email address(es)
 * @param mailParams.subject - Email subject line
 * @param mailParams.categories - SendGrid categories for tracking
 * @param mailParams.attachments - Optional file attachments
 * @param mailParams.vertraulich - Keep the variables out of the activity log
 * @param mailParams.template - Template name to use
 * @param mailParams.variables - Variables to inject into the template
 * @param mailParams.rahmen - Header, colours and footer
 * @param mailParams.von - Sender name
 * @param mailParams.text - Plain text version
 * @returns The email that was handed over, or undefined if it failed
 * @example
 * await sendMail({
 *   to: 'user@example.com',
 *   subject: 'Welcome',
 *   categories: ['welcome'],
 *   template: 'welcome',
 *   variables: { name: 'John', veranstaltung: 'Event', hostname: 'brahmsee.digital' }
 * })
 */
export async function sendMail(mailParams: EMailParams) {
  try {
    const { subject, rahmen, variables } = mailParams
    const html = await compile(mailParams.template, { ...variables, subject }, rahmen)
    if (html === null) {
      return
    }

    const mail: EMail = {
      from: { email: ABSENDER, name: mailParams.von ?? variables.hostname },
      to: parseMaybeArray(mailParams.to),
      attachments: formatAttachments(mailParams.attachments),
      subject,
      categories: mailParams.categories,
      html,
      text: mailParams.text,
    }

    await logActivity({
      type: 'EMAIL',
      description: subject,
      subjectType: '',
      metadata: mailParams.vertraulich ? { ...mailParams, variables: undefined, text: undefined } : mailParams,
    })

    await versende(mail)
    // Codes und Links zum Login stehen in der Entwicklung nur hier
    if (!versandAktiv()) console.log(html)
    return mail
  } catch (error: unknown) {
    console.error(error)
    if (error instanceof Error) {
      logger.error('Failed sending email!', {
        message: error.message,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-explicit-any
        response: (error as any)?.response?.body,
      })
    } else {
      logger.error('Failed sending email!', {
        message: 'Unknown error',
      })
    }
  }
}

/**
 * Encodes German umlauts and special characters to HTML entities.
 * @param html - The HTML string to encode
 * @returns The encoded HTML string
 * @internal
 */
function encodeHtmlEntries(html: string): string {
  return html
    .replaceAll('ä', '&auml;')
    .replaceAll('Ä', '&Auml;')
    .replaceAll('ö', '&ouml;')
    .replaceAll('Ö', '&Ouml;')
    .replaceAll('ü', '&uuml;')
    .replaceAll('Ü', '&Uuml;')
    .replaceAll('ß', '&szlig;')
}

/**
 * Formats email attachments by converting Buffer content to base64 strings.
 * @param attachments - The attachments to format
 * @returns An array of formatted attachments with base64 content
 * @internal
 */
function formatAttachments(
  attachments: { content: string | Buffer; filename: string; type: string }[] | undefined
): { content: string; filename: string; type: string }[] {
  if (!attachments) return []

  return attachments.map((attachment) => {
    if (Buffer.isBuffer(attachment.content)) {
      return {
        ...attachment,
        content: attachment.content.toString('base64'),
      }
    } else if (typeof attachment.content === 'string') {
      return {
        ...attachment,
        content: attachment.content,
      }
    } else {
      throw new Error('Attachment content is not a string or buffer')
    }
  })
}

/**
 * Parses a value that may be a single string or an array of strings.
 * @param maybeArray - The value to parse
 * @returns An array of strings
 * @internal
 */
function parseMaybeArray(maybeArray?: string | string[]): string[] {
  if (maybeArray === undefined) return []
  if (Array.isArray(maybeArray)) {
    return maybeArray
  } else {
    return [maybeArray]
  }
}
