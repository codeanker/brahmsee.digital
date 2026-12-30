import type { StatusColors } from '@/helpers/getAccountStatusColors'

type Stand = { text: string; color: StatusColors }

/** Stand einer Abrechnung, wie ihn die Verwaltung und die Crew sehen */
export const abrechnungStaende = {
  ENTWURF: { text: 'Entwurf', color: 'muted' },
  EINGEREICHT: { text: 'Zu prüfen', color: 'warning' },
  ZURUECKGEGEBEN: { text: 'Zurückgegeben', color: 'warning' },
  ABGELEHNT: { text: 'Abgelehnt', color: 'danger' },
  FREIGEGEBEN: { text: 'Freigegeben', color: 'secondary' },
  ERSTATTET: { text: 'Erstattet', color: 'secondary' },
} satisfies Record<string, Stand>

/** Stand eines Crewmitglieds über alle seine Abrechnungen */
export const freigabeStaende = {
  NICHT_FREIGEGEBEN: { text: 'Nicht freigegeben', color: 'muted' },
  OHNE_FORMULAR: { text: 'Formular fehlt', color: 'warning' },
  GESENDET: { text: 'Formular gesendet', color: 'muted' },
  ZU_PRUEFEN: { text: 'Zu prüfen', color: 'warning' },
  ZURUECKGEGEBEN: { text: 'Zurückgegeben', color: 'warning' },
  FREIGEGEBEN: { text: 'Freigegeben', color: 'secondary' },
  ERSTATTET: { text: 'Erstattet', color: 'secondary' },
} satisfies Record<string, Stand>
