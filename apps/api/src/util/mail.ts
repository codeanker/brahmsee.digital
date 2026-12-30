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

type EMailParams = {
  to: string | string[]
  bcc?: string | string[]
  subject: string
  categories: string[]
  attachments?: {
    content: string | Buffer
    filename: string
    type: string
  }[]
  skipHtmlEncode?: boolean
  /** Die E-Mail enthält einen Code oder Link für den Login. Er steht dann nicht in der Aktivität. */
  vertraulich?: boolean
  template: string
  variables: Variables
}

type EMail = {
  from: string
  to: string[]
  bcc?: string[]
  subject: string
  html: string
  categories: string[]
  attachments: {
    content: string
    filename: string
    type: string
  }[]
}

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
 * @returns The compiled HTML string, or null if compilation fails
 * @internal
 */
async function compile(templateName: string, variables: Variables): Promise<string | null> {
  const { abs, contents } = await readTemplate(templateName)
  const template = Handlebars.compile(contents, {
    strict: true,
  })
  const mjml = template(variables)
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

/**
 * Sends an email using SendGrid with template compilation support.
 * This function compiles MJML templates with Handlebars, logs the activity,
 * and sends the email via SendGrid (or logs it in development mode).
 * @param mailParams - The email parameters
 * @param mailParams.to - Recipient email address(es)
 * @param mailParams.bcc - Optional BCC email address(es)
 * @param mailParams.subject - Email subject line
 * @param mailParams.categories - SendGrid categories for tracking
 * @param mailParams.attachments - Optional file attachments
 * @param mailParams.skipHtmlEncode - Skip encoding German umlauts to HTML entities
 * @param mailParams.vertraulich - Keep the variables out of the activity log
 * @param mailParams.template - Template name to use
 * @param mailParams.variables - Variables to inject into the template
 * @returns The SendGrid response or the email object in development mode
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
    let subject = mailParams.subject
    const sendWithTemplate = 'no-template'

    // set mail categories for sendgrid
    const categories = [
      process.env.NODE_ENV ?? '',
      process.env.VERSION ?? '',
      sendWithTemplate,
      ...mailParams.categories,
    ]

    let html = await compile(mailParams.template, {
      ...mailParams.variables,
      subject,
    })
    if (html === null) {
      return
    }

    // convert umlaute to html entires
    if (!mailParams.skipHtmlEncode) {
      html = encodeHtmlEntries(html)
    }

    if (process.env.NODE_ENV != 'production') {
      subject += ` [${process.env.NODE_ENV}]`
    }

    const mailToSend: EMail = {
      from: `${mailParams.variables.hostname}<noreply@brahmsee.digital>`,
      to: parseMaybeArray(mailParams.to),
      attachments: formatAttachments(mailParams.attachments),
      subject,
      categories,
      html,
    }

    await logActivity({
      type: 'EMAIL',
      description: mailParams.subject,
      subjectType: '',
      metadata: mailParams.vertraulich ? { ...mailParams, variables: undefined } : mailParams,
    })

    const to = Array.isArray(mailToSend.to) ? mailToSend.to.join(', ') : mailToSend.to
    const bcc = mailToSend.bcc ? (Array.isArray(mailToSend.bcc) ? mailToSend.bcc.join(', ') : mailToSend.bcc) : ''
    // send mail
    if (config.mail.sendMails === 'true' && config.mail.sendgridApiKey) {
      console.log(`sending mail (${sendWithTemplate}) to "${to}" with subject "${mailParams.subject}"`)
      return await sgMail.sendMultiple(mailToSend)
    } else {
      console.log('///////////////////////////////////////')
      console.log('Sending Email')
      console.log(`from: ${mailToSend.from}`)
      console.log(`to: ${to}`)
      if (mailToSend.bcc) console.log(`bcc: ${bcc}`)
      console.log(`subject: ${mailToSend.subject}`)
      console.log(mailToSend.html)
      console.log('////////////////////////////////////////')

      return mailToSend
    }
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
