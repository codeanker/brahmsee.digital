import doSanitizeHtml from 'sanitize-html'

/**
 * Lässt nur die Auszeichnungen durch, die unser Texteditor und die Suche erzeugen.
 */
export function sanitizeHtml(html?: string | null): string {
  if (!html) {
    return ''
  }

  return doSanitizeHtml(html, {
    allowedTags: [
      'h2',
      'h3',
      'p',
      'br',
      'hr',
      'strong',
      'em',
      's',
      'u',
      'mark',
      'blockquote',
      'a',
      'ul',
      'ol',
      'li',
      'img',
    ],
    allowedAttributes: {
      a: ['href', 'target', 'rel'],
      img: ['src', 'alt', 'style'],
    },
    transformTags: {
      a: (tagName, attribs) => ({
        tagName,
        attribs: attribs.target === '_blank' ? { ...attribs, rel: 'noopener noreferrer' } : attribs,
      }),
    },
  })
}
