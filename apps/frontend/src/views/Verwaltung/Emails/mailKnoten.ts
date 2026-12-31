import { mergeAttributes, Node, type Editor } from '@tiptap/vue-3'
import { TextSelection } from '@tiptap/pm/state'

import { platzhalter, type Platzhalter } from '@codeanker/api'

/** Knoten für E-Mails. Welche es gibt und was sie speichern, legt `inhalt.ts` im Server fest. */

const PlatzhalterKnoten = Node.create({
  name: 'platzhalter',
  group: 'inline',
  inline: true,
  atom: true,
  addAttributes: () => ({ name: { default: 'vorname', parseHTML: (element) => element.dataset.platzhalter } }),
  parseHTML: () => [{ tag: 'span[data-platzhalter]' }],
  renderHTML: ({ node }) => {
    const name = node.attrs.name as Platzhalter
    return ['span', { 'data-platzhalter': name, class: 'platzhalter' }, platzhalter[name]]
  },
  renderText: ({ node }) => `{${node.attrs.name}}`,
})

/** Zeile der Angaben, in der die Schreibmarke steht */
function zeileVon({ state }: Pick<Editor, 'state'>) {
  const { $from } = state.selection
  for (let tiefe = $from.depth; tiefe > 0; tiefe--) {
    if ($from.node(tiefe).type.name === 'angabe') {
      const tabelle = $from.node(tiefe - 1)
      const zeile = $from.node(tiefe)
      return {
        zeile,
        tabelle,
        index: $from.index(tiefe - 1),
        start: $from.before(tiefe),
        ende: $from.after(tiefe),
        tabelleStart: $from.before(tiefe - 1),
        tabelleEnde: $from.after(tiefe - 1),
        imWert: $from.index(tiefe) === 1,
        amAnfang: $from.parentOffset === 0 && state.selection.empty,
      }
    }
  }
  return undefined
}

const leereZeile = { type: 'angabe', content: [{ type: 'angabeName' }, { type: 'angabeWert' }] }

/** Kasten mit Bezeichnungen und Werten, z.B. Treffpunkt und Uhrzeit */
const Angaben = Node.create({
  name: 'angaben',
  group: 'block',
  content: 'angabe+',
  isolating: true,
  parseHTML: () => [{ tag: 'div[data-angaben]' }],
  renderHTML: ({ HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes, { 'data-angaben': '', class: 'angaben' }), 0],
  addKeyboardShortcuts() {
    const { editor } = this
    /** Setzt die Schreibmarke in die Zelle, die hinter `position` beginnt */
    const springe = (position: number, richtung: 1 | -1) =>
      editor
        .chain()
        .command(({ tr }) => {
          tr.setSelection(TextSelection.near(tr.doc.resolve(position), richtung))
          return true
        })
        .run()
    const naechsteZeile = (hier: NonNullable<ReturnType<typeof zeileVon>>) =>
      editor
        .chain()
        .insertContentAt(hier.ende, leereZeile)
        .setTextSelection(hier.ende + 2)
        .run()
    return {
      Enter: () => {
        const hier = zeileVon(editor)
        if (!hier) return false
        const letzte = hier.index === hier.tabelle.childCount - 1
        // Wie bei einer Liste: Enter in einer leeren letzten Zeile verlässt den Kasten
        if (letzte && hier.zeile.textContent === '' && hier.zeile.child(0).childCount + hier.zeile.child(1).childCount === 0 && hier.index > 0) {
          return editor
            .chain()
            .deleteRange({ from: hier.start, to: hier.ende })
            .insertContentAt(hier.start + 1, { type: 'paragraph' })
            .setTextSelection(hier.start + 2)
            .run()
        }
        return naechsteZeile(hier)
      },
      Tab: () => {
        const hier = zeileVon(editor)
        if (!hier) return false
        if (!hier.imWert) return springe(hier.start + hier.zeile.child(0).nodeSize + 2, 1)
        if (hier.index < hier.tabelle.childCount - 1) return springe(hier.ende + 2, 1)
        return naechsteZeile(hier)
      },
      'Shift-Tab': () => {
        const hier = zeileVon(editor)
        if (!hier) return false
        if (hier.imWert) return springe(hier.start + 2, 1)
        return hier.index > 0 ? springe(hier.start - 2, -1) : false
      },
      Backspace: () => {
        const hier = zeileVon(editor)
        if (!hier?.amAnfang) return false
        if (hier.imWert) return springe(hier.start + hier.zeile.child(0).nodeSize, -1)
        const leer = hier.zeile.child(0).childCount + hier.zeile.child(1).childCount === 0
        if (!leer) return true
        if (hier.tabelle.childCount === 1) {
          return editor.chain().deleteRange({ from: hier.tabelleStart, to: hier.tabelleEnde }).run()
        }
        const chain = editor.chain().deleteRange({ from: hier.start, to: hier.ende })
        return hier.index > 0 ? chain.run() && springe(hier.start - 2, -1) : chain.run()
      },
    }
  },
})

const Angabe = Node.create({
  name: 'angabe',
  content: 'angabeName angabeWert',
  parseHTML: () => [{ tag: 'div[data-angabe]' }],
  renderHTML: ({ HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes, { 'data-angabe': '', class: 'angabe' }), 0],
})

const zelle = (name: string, hinweis: string) =>
  Node.create({
    name,
    content: 'inline*',
    isolating: true,
    parseHTML: () => [{ tag: `div[data-zelle="${name}"]` }],
    renderHTML: ({ HTMLAttributes, node }) => [
      'div',
      mergeAttributes(HTMLAttributes, { 'data-zelle': name, ...(node.childCount === 0 && { 'data-hinweis': hinweis }) }),
      0,
    ],
  })

const Schaltflaeche = Node.create({
  name: 'schaltflaeche',
  group: 'block',
  atom: true,
  addAttributes: () => ({ text: { default: '' }, ziel: { default: 'TICKETS' }, adresse: { default: '' } }),
  parseHTML: () => [{ tag: 'div[data-schaltflaeche]', getAttrs: (element) => JSON.parse(element.dataset.schaltflaeche || '{}') }],
  renderHTML: ({ node }) => [
    'div',
    { 'data-schaltflaeche': JSON.stringify(node.attrs), class: 'schaltflaeche', title: 'Doppelklick zum Ändern' },
    ['span', node.attrs.text as string],
  ],
})

const Bild = Node.create({
  name: 'bild',
  group: 'block',
  atom: true,
  addAttributes: () => ({ bildId: { default: '' }, text: { default: '' } }),
  parseHTML: () => [
    { tag: 'img[data-bild]', getAttrs: (element) => ({ bildId: element.dataset.bild, text: element.getAttribute('alt') ?? '' }) },
  ],
  renderHTML: ({ node }) => [
    'img',
    { 'data-bild': node.attrs.bildId, src: `/api/mail/bild/${node.attrs.bildId}`, alt: node.attrs.text, title: 'Doppelklick zum Ändern' },
  ],
})

/** Teile, die der Server füllt. Im Editor steht nur, was an dieser Stelle kommt. */
const baustein = (name: string, text: string) =>
  Node.create({
    name,
    group: 'block',
    atom: true,
    parseHTML: () => [{ tag: `div[data-baustein="${name}"]` }],
    renderHTML: () => ['div', { 'data-baustein': name, class: 'baustein' }, text],
  })

export const mailKnoten = [
  PlatzhalterKnoten,
  Angaben,
  Angabe,
  zelle('angabeName', 'Bezeichnung'),
  zelle('angabeWert', 'Angabe'),
  Schaltflaeche,
  Bild,
  baustein('ticket', 'Hier steht das Ticket.'),
  baustein('kontohinweis', 'Hier steht, wie sich das Konto öffnen lässt.'),
]

export const neueAngaben = { type: 'angaben', content: [leereZeile, leereZeile] }
