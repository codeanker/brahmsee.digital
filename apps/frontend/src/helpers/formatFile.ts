const fileTypes: Record<string, string> = {
  'application/pdf': 'PDF',
  'application/zip': 'ZIP',
  'application/msword': 'Word',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'Word',
  'application/vnd.ms-excel': 'Excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'Excel',
  'image/jpeg': 'JPG',
  'image/png': 'PNG',
}

/** Größe einer Datei, z.B. „84 KB“ oder „1,2 MB“. */
function formatFileSize(bytes: number): string {
  if (bytes < 1_000_000) {
    return `${Math.max(1, Math.round(bytes / 1000))} KB`
  }
  return `${(bytes / 1_000_000).toLocaleString('de', { maximumFractionDigits: 1 })} MB`
}

/** Art und Größe einer Datei, z.B. „PDF, 84 KB“. Fehlt eine Angabe, steht nur die andere da. */
export function formatFileInfo(mimetype: string | null, size: number | null): string {
  const art = mimetype === null ? undefined : fileTypes[mimetype]
  return [art, size === null ? undefined : formatFileSize(size)].filter(Boolean).join(', ')
}
