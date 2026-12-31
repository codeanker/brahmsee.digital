import type { MailInhalt, MailKnoten, MailMarke } from '@codeanker/api'

/** Angaben je Knoten, die der Server speichert, in seiner Reihenfolge */
const angaben: Record<string, string[]> = {
  heading: ['level'],
  platzhalter: ['name'],
  schaltflaeche: ['text', 'ziel', 'adresse'],
  bild: ['bildId', 'text'],
}

const marke = (eintrag: MailMarke): MailMarke =>
  eintrag.type === 'link' ? { type: 'link', attrs: { href: eintrag.attrs.href } } : { type: eintrag.type }

function knoten({ type, text, marks, attrs, content }: MailKnoten): MailKnoten {
  const namen = angaben[type]
  return {
    type,
    ...(text !== undefined && { text }),
    ...(marks?.length && { marks: marks.map(marke) }),
    ...(namen && { attrs: Object.fromEntries(namen.map((name) => [name, attrs?.[name] ?? ''])) }),
    ...(content?.length && { content: content.map(knoten) }),
  }
}

/**
 * Dokument in einer festen Form. Der Editor ergänzt Angaben, die der Server nicht speichert. Ohne diesen Schritt sähe
 * eine gespeicherte E-Mail immer aus wie geändert.
 */
export const sauber = ({ content }: MailInhalt): MailInhalt => ({ type: 'doc', content: content.map(knoten) })

export const leererInhalt = (): MailInhalt => ({ type: 'doc', content: [{ type: 'paragraph' }] })

/** Steht noch nichts drin? Eine leere Zeile zählt nicht. */
export const istLeer = ({ content }: MailInhalt) => content.every(({ type, content }) => type === 'paragraph' && !content?.length)
