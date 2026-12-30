import type { Marketing } from '@/components/oeffentlich/marketing'
import type { Marketingseite } from '@/composables/useMarketing'

/** Alle Texte der Seite, die sich hier bearbeiten lassen. Fragen speichern sich einzeln. */
export function toEntwurf({ landingSettings: texte, heroImages, kontaktName, kontaktTelefon, ohneText }: Marketingseite) {
  const gruende = texte?.miscellaneousItems.map(({ title, content }) => ({ title, content })) ?? []
  // Drei Plätze sind immer da, leere werden nicht gespeichert
  while (gruende.length < 3) gruende.push({ title: '', content: '' })
  return {
    heroTitle: texte?.heroTitle ?? '',
    heroSubtitle: texte?.heroSubtitle ?? '',
    bilder: heroImages.map(({ fileId, name }) => ({ fileId, name: name ?? '' })),
    eventDetailsTitle: texte?.eventDetailsTitle ?? '',
    eventDetailsContent: ohneText ? '' : (texte?.eventDetailsContent ?? ''),
    gruende,
    faqVisible: texte?.faqVisible ?? false,
    faqEmail: texte?.faqEmail ?? '',
    kontaktName: kontaktName ?? '',
    kontaktTelefon: kontaktTelefon ?? '',
    instagramUrl: texte?.instagramUrl ?? '',
    facebookUrl: texte?.facebookUrl ?? '',
  }
}

export type Entwurf = ReturnType<typeof toEntwurf>

export const toPatch = ({ gruende, ...entwurf }: Entwurf) => ({
  ...entwurf,
  gruende: gruende.filter(({ title }) => title.trim() !== ''),
})

/** Die Seite, wie sie mit dem Entwurf aussehen würde. `urls` sind die Adressen der Bilder je Datei. */
export function toVorschau(seite: Marketingseite, entwurf: Entwurf, urls: Record<string, string>): Marketing {
  const { gruende, bilder, kontaktName, kontaktTelefon, ...texte } = toPatch(entwurf)
  return {
    ...seite,
    kontaktName,
    kontaktTelefon,
    heroImages: bilder.map(({ fileId, name }) => ({ name, url: urls[fileId] ?? '' })),
    landingSettings: {
      ...(seite.landingSettings ?? {
        miscellaneousTitle: null,
        miscellaneousSubtitle: null,
        instagramVisible: null,
        facebookVisible: null,
        heroImages: [],
      }),
      ...texte,
      miscellaneousVisible: gruende.length > 0,
      miscellaneousItems: gruende,
    },
  }
}
