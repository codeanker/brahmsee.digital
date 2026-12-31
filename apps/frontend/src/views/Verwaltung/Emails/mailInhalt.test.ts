import { describe, expect, it } from 'vitest'

import { istLeer, leererInhalt, sauber } from './mailInhalt'

describe('sauber', () => {
  it('lässt weg, was nur der Editor kennt', () => {
    const link = { type: 'link', attrs: { target: '_blank', href: 'https://example.org', rel: 'noopener', class: null } }
    expect(
      sauber({
        type: 'doc',
        content: [
          { type: 'orderedList', attrs: { start: 1 }, content: [{ type: 'listItem', content: [{ type: 'paragraph' }] }] },
          { type: 'paragraph', content: [{ type: 'text', marks: [link as never], text: 'Hier' }] },
        ],
      })
    ).toEqual({
      type: 'doc',
      content: [
        { type: 'orderedList', content: [{ type: 'listItem', content: [{ type: 'paragraph' }] }] },
        { type: 'paragraph', content: [{ type: 'text', text: 'Hier', marks: [{ type: 'link', attrs: { href: 'https://example.org' } }] }] },
      ],
    })
  })

  it('schreibt gleiche Dokumente gleich, egal wie die Angaben sortiert sind', () => {
    const a = sauber({ type: 'doc', content: [{ type: 'schaltflaeche', attrs: { ziel: 'TICKETS', adresse: '', text: 'Tickets' } }] })
    const b = sauber({ type: 'doc', content: [{ attrs: { text: 'Tickets', ziel: 'TICKETS', adresse: '' }, type: 'schaltflaeche' }] })
    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
  })
})

describe('istLeer', () => {
  it('erkennt leere und gefüllte Texte', () => {
    expect(istLeer(leererInhalt())).toBe(true)
    expect(istLeer({ type: 'doc', content: [{ type: 'ticket' }] })).toBe(false)
  })
})
