import type { MailInhalt, MailKnoten, MailMarke, Platzhalter, Ziel } from './inhalt.js'

export type Mailticket = { name: string; gliederung: string; wann: string; wo: string }

/** Alles, was in einer E-Mail von der empfangenden Person abhängt */
export type Mailwerte = {
  texte: Partial<Record<Platzhalter, string>>
  /** Ohne Adresse fällt die Schaltfläche weg */
  links: Partial<Record<Ziel, string>>
  tickets?: Mailticket[]
  /** Fertiger Satz zum Konto, z.B. mit dem Code zum Zuordnen */
  konto?: { text: string; link: string; linkText: string }
}

const zeichen: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '{': '&#123;', '}': '&#125;' }
export const maskiere = (wert: string) => wert.replace(/[&<>"'{}]/g, (treffer) => zeichen[treffer]!)

/** Ersetzt „{vorname}“ in Betreff und Vorschautext, unbekannte Namen bleiben stehen */
export const setzeEin = (vorlage: string, { texte }: Pick<Mailwerte, 'texte'>) =>
  vorlage.replace(/\{(\w+)\}/g, (alles, name: string) => texte[name as Platzhalter] ?? alles)

/** Ein Absatz fällt weg, wenn er sich auf eine Angabe bezieht, die es hier nicht gibt */
function fehltAngabe(knoten: MailKnoten, werte: Mailwerte): boolean {
  if (knoten.type === 'platzhalter') return !werte.texte[knoten.attrs?.name as Platzhalter]
  return (knoten.content ?? []).some((kind) => fehltAngabe(kind, werte))
}

function mitMarken(html: string, marken: MailMarke[] = [], farbe: string) {
  return marken.reduce((innen, marke) => {
    if (marke.type === 'link') return `<a href="${maskiere(marke.attrs.href)}" style="color:${farbe}">${innen}</a>`
    return marke.type === 'bold' ? `<strong>${innen}</strong>` : `<em>${innen}</em>`
  }, html)
}

function zeileHtml(knoten: MailKnoten[] = [], werte: Mailwerte, farbe: string): string {
  return knoten
    .map((teil) => {
      if (teil.type === 'hardBreak') return '<br />'
      const text = teil.type === 'platzhalter' ? (werte.texte[teil.attrs?.name as Platzhalter] ?? '') : (teil.text ?? '')
      return mitMarken(maskiere(text).replaceAll('\n', '<br />'), teil.marks, farbe)
    })
    .join('')
}

function listeHtml(liste: MailKnoten, werte: Mailwerte, farbe: string): string {
  const art = liste.type === 'orderedList' ? 'ol' : 'ul'
  const punkte = (liste.content ?? []).filter((punkt) => !fehltAngabe(punkt, werte)).map((punkt) => {
    const inhalt = (punkt.content ?? []).map((kind) =>
      kind.type === 'paragraph' ? zeileHtml(kind.content, werte, farbe) : listeHtml(kind, werte, farbe)
    )
    return `<li style="margin:0 0 4px">${inhalt.join('<br />')}</li>`
  })
  if (punkte.length === 0) return ''
  return `<${art} style="margin:0;padding-left:20px">${punkte.join('')}</${art}>`
}

const abstand = 'padding="0 0 16px"'
const textblock = (html: string) => `<mj-text ${abstand}>${html}</mj-text>`

function angabenHtml(knoten: MailKnoten, werte: Mailwerte, farbe: string) {
  const zeilen = (knoten.content ?? []).filter((angabe) => !fehltAngabe(angabe, werte))
  if (zeilen.length === 0) return ''
  const html = zeilen.map(({ content = [] }, index) => {
    const oben = index === 0 ? 12 : 5
    const unten = index === zeilen.length - 1 ? 12 : 5
    return `<tr><td style="padding:${oben}px 8px ${unten}px 16px;color:#4b5563;width:36%;vertical-align:top">${zeileHtml(content[0]?.content, werte, farbe)}</td><td style="padding:${oben}px 16px ${unten}px 0;font-weight:600;vertical-align:top">${zeileHtml(content[1]?.content, werte, farbe)}</td></tr>`
  })
  return textblock(
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f0fdf4;border-radius:10px;font-size:14px;line-height:20px">${html.join('')}</table>`
  )
}

const ticketHtml = ({ name, gliederung, wann, wo }: Mailticket) =>
  textblock(
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#dcfce7;border-radius:12px;line-height:20px"><tr><td colspan="2" style="padding:16px 20px;border-bottom:2px dashed #86efac"><span style="font-size:13px;color:#166534">Ticket</span><br /><strong style="font-size:20px;line-height:26px">${maskiere(name)}</strong><br /><span style="font-size:14px;color:#374151">${maskiere(gliederung)}</span></td></tr><tr style="font-size:14px"><td style="padding:14px 8px 16px 20px;width:50%;vertical-align:top"><span style="font-size:13px;color:#4b5563">Wann</span><br /><strong>${maskiere(wann)}</strong></td><td style="padding:14px 20px 16px 0;vertical-align:top"><span style="font-size:13px;color:#4b5563">Wo</span><br /><strong>${maskiere(wo)}</strong></td></tr></table>`
  )

const knopf = (text: string, href: string, farbe: string) =>
  `<mj-button align="left" ${abstand} inner-padding="12px 20px" border-radius="8px" font-size="15px" font-weight="600" background-color="${farbe}" color="#ffffff" href="${maskiere(href)}">${maskiere(text)}</mj-button>`

function blockMjml(knoten: MailKnoten, werte: Mailwerte, farbe: string, bildAdresse: (id: string) => string): string {
  switch (knoten.type) {
    case 'heading':
      return fehltAngabe(knoten, werte)
        ? ''
        : `<mj-text ${abstand} font-size="22px" line-height="28px" font-weight="700"><h1 style="margin:0;font-size:22px;line-height:28px">${zeileHtml(knoten.content, werte, farbe)}</h1></mj-text>`
    case 'paragraph':
      return !knoten.content?.length || fehltAngabe(knoten, werte) ? '' : textblock(zeileHtml(knoten.content, werte, farbe))
    case 'bulletList':
    case 'orderedList':
    {
      const html = listeHtml(knoten, werte, farbe)
      return html && textblock(html)
    }
    case 'angaben':
      return angabenHtml(knoten, werte, farbe)
    case 'schaltflaeche': {
      const { text = '', ziel, adresse } = knoten.attrs ?? {}
      const href = ziel === 'ADRESSE' ? String(adresse) : werte.links[ziel as Ziel]
      return href ? knopf(String(text), href, farbe) : ''
    }
    case 'bild':
      return `<mj-image ${abstand} border-radius="8px" src="${maskiere(bildAdresse(String(knoten.attrs?.bildId)))}" alt="${maskiere(String(knoten.attrs?.text ?? ''))}" />`
    case 'ticket':
      return (werte.tickets ?? []).map(ticketHtml).join('')
    case 'kontohinweis':
      return werte.konto
        ? textblock(`${maskiere(werte.konto.text)} <a href="${maskiere(werte.konto.link)}" style="color:${farbe}">${maskiere(werte.konto.linkText)}</a>`)
        : ''
    default:
      return ''
  }
}

/** MJML für den Textteil. Alle Werte sind maskiert, auch gegen geschweifte Klammern im Rahmen. */
export const inhaltMjml = (inhalt: MailInhalt, werte: Mailwerte, farbe: string, bildAdresse: (id: string) => string) =>
  inhalt.content.map((knoten) => blockMjml(knoten, werte, farbe, bildAdresse)).join('\n')

function klartext(knoten: MailKnoten, werte: Mailwerte): string {
  switch (knoten.type) {
    case 'text':
      return knoten.text ?? ''
    case 'platzhalter':
      return werte.texte[knoten.attrs?.name as Platzhalter] ?? ''
    case 'hardBreak':
      return '\n'
    case 'schaltflaeche': {
      const { text, ziel, adresse } = knoten.attrs ?? {}
      const href = ziel === 'ADRESSE' ? adresse : werte.links[ziel as Ziel]
      return href ? `${text}: ${href}` : ''
    }
    case 'ticket':
      return (werte.tickets ?? []).map(({ name, wann, wo }) => `Ticket: ${name}, ${wann}, ${wo}`).join('\n')
    case 'kontohinweis':
      return werte.konto ? `${werte.konto.text} ${werte.konto.link}` : ''
    case 'angaben':
      return (knoten.content ?? [])
        .filter((angabe) => !fehltAngabe(angabe, werte))
        .map(({ content = [] }) => content.map((zelle) => klartext(zelle, werte)).join(': '))
        .join('\n')
    case 'bulletList':
    case 'orderedList':
      return (knoten.content ?? []).filter((punkt) => !fehltAngabe(punkt, werte)).map((punkt) => `- ${klartext(punkt, werte)}`).join('\n')
    case 'paragraph':
    case 'heading':
      if (fehltAngabe(knoten, werte)) return ''
  }
  return (knoten.content ?? []).map((kind) => klartext(kind, werte)).join('')
}

/** Fassung ohne Gestaltung, für Postfächer, die kein HTML zeigen */
export const inhaltText = (inhalt: MailInhalt, werte: Mailwerte) =>
  inhalt.content
    .map((knoten) => klartext(knoten, werte))
    .filter((teil) => teil.trim() !== '')
    .join('\n\n')
