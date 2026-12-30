import { describe, expect, it } from 'vitest'

import { sanitizeHtml } from './sanitizeHtml'

describe('sanitizeHtml', () => {
  it('gibt für leere Werte einen leeren Text zurück', () => {
    expect(sanitizeHtml(undefined)).toBe('')
    expect(sanitizeHtml(null)).toBe('')
  })

  it('entfernt Skripte und Ereignisse', () => {
    expect(sanitizeHtml('<p onclick="alert(1)">Hallo<script>alert(1)</script></p>')).toBe('<p>Hallo</p>')
    expect(sanitizeHtml('<img src="x.png" onerror="alert(1)">')).toBe('<img src="x.png" />')
    expect(sanitizeHtml('<a href="javascript:alert(1)">Link</a>')).toBe('<a>Link</a>')
  })

  it('behält Auszeichnungen aus dem Texteditor', () => {
    const html = '<h2>Titel</h2><p><strong>fett</strong> <mark>markiert</mark></p><ul><li>Punkt</li></ul>'
    expect(sanitizeHtml(html)).toBe(html)
  })

  it('sichert Links ab, die ein neues Fenster öffnen', () => {
    expect(sanitizeHtml('<a href="https://example.org" target="_blank">Link</a>')).toBe(
      '<a href="https://example.org" target="_blank" rel="noopener noreferrer">Link</a>'
    )
  })
})
