import { describe, expect, it } from 'vitest'

import { formatFileInfo } from './formatFile'

describe('formatFileInfo', () => {
  it.each([
    ['application/pdf', 84_000, 'PDF, 84 KB'],
    ['image/png', 1_240_000, 'PNG, 1,2 MB'],
    ['image/png', 12, 'PNG, 1 KB'],
    ['application/pdf', null, 'PDF'],
    ['application/unbekannt', 61_000, '61 KB'],
    [null, null, ''],
  ])('%s mit %s Byte', (mimetype, size, erwartet) => {
    expect(formatFileInfo(mimetype, size)).toBe(erwartet)
  })
})
