import { computed } from 'vue'
import { useRoute } from 'vue-router'

/** Weg von der Startseite bis zur geöffneten Seite, aus den Angaben in den Routen */
export function useBreadcrumbs() {
  const route = useRoute()

  return computed(() =>
    route.matched.flatMap((match) =>
      (match.meta.breadcrumbs ?? [])
        .map((crumb) => (typeof crumb === 'function' ? crumb(route) : crumb))
        .filter((crumb) => crumb !== undefined)
        .map(({ text, to }) => ({ text, to: to ?? match }))
    )
  )
}
