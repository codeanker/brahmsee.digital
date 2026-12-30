/** Text ohne Auszeichnung, für Felder, in denen früher HTML stand */
export function htmlToText(value: string | null | undefined): string {
  return new DOMParser().parseFromString(value ?? '', 'text/html').body.textContent?.trim() ?? ''
}
