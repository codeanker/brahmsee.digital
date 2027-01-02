import { BanknotesIcon, CalendarDaysIcon, MapPinIcon, UserGroupIcon } from '@heroicons/vue/24/outline'
import { computed, type FunctionalComponent } from 'vue'

import { formatZeitraum } from '@/helpers/formatZeitraum'
import { formatCent } from '@codeanker/helpers'
import { anmeldungGesperrt, type Marketing } from './marketing'

/** Nur Webadressen, keine anderen Verweise aus gespeichertem Text */
const webadresse = (url?: string | null) => (url && /^https?:\/\//i.test(url) ? url : undefined)

/** Was auf der Marketingseite steht, gleich für die gezeichnete und die schlichte Fassung */
export function useMarketingInhalt(seite: () => Marketing) {
  const texte = computed(() => seite().landingSettings)
  const gesperrt = computed(() => anmeldungGesperrt(seite()))
  const zurAnmeldung = computed(() => ({
    name: 'Public Anmeldung',
    params: { unterveranstaltungId: seite().id },
  }))

  const zeitraum = (mitJahr: boolean) => formatZeitraum(seite().veranstaltung.beginn, seite().veranstaltung.ende, mitJahr)
  const fakten = computed(() => {
    const { veranstaltung, teilnahmegebuehr } = seite()
    const beitrag = formatCent(teilnahmegebuehr)
    const liste: { name: string; wert: string | null | undefined; icon: FunctionalComponent }[] = [
      { name: 'Wann', wert: zeitraum(true), icon: CalendarDaysIcon },
      { name: 'Wo', wert: veranstaltung.ort?.name, icon: MapPinIcon },
      { name: 'Für wen', wert: veranstaltung.zielgruppe, icon: UserGroupIcon },
      {
        name: 'Beitrag',
        wert: veranstaltung._count.mahlzeiten > 0 ? `${beitrag}, Essen inklusive` : beitrag,
        icon: BanknotesIcon,
      },
    ]
    return liste.filter(({ wert }) => !!wert)
  })

  const beschreibung = computed(() => ({
    titel: texte.value?.eventDetailsTitle,
    text: texte.value?.eventDetailsContent,
    bilder: seite().heroImages.slice(0, 4),
  }))
  const gruende = computed(() => ({
    titel: texte.value?.miscellaneousTitle || 'Drei Gründe',
    untertitel: texte.value?.miscellaneousSubtitle,
    liste: texte.value?.miscellaneousVisible ? seite().gruende : [],
  }))
  const programm = computed(() => {
    const { punkte = [], titel, publicReadToken } = seite().programm ?? {}
    return {
      titel: titel || 'Programm',
      punkte,
      drucken: { name: 'Public Programm', params: { publicReadToken } },
    }
  })
  /** Nach Kategorien, die erste Frage steht offen da, damit man sieht, dass sich etwas aufklappen lässt */
  const fragen = computed(() =>
    texte.value?.faqVisible ? Object.entries(seite().faqs).filter(([, liste]) => liste.length > 0) : []
  )
  const kontakt = computed(() => {
    const { kontaktName: name, kontaktTelefon: telefon } = seite()
    const email = texte.value?.faqEmail
    return {
      name,
      email: email ? { href: `mailto:${email}`, text: email } : undefined,
      telefon: telefon ? { href: `tel:${telefon.replaceAll(' ', '')}`, text: telefon } : undefined,
    }
  })

  const sprungmarken = computed(() =>
    [
      { id: 'beschreibung', name: beschreibung.value.titel, da: !!beschreibung.value.text },
      { id: 'gruende', name: 'Drei Gründe', da: gruende.value.liste.length > 0 },
      { id: 'programm', name: 'Programm', da: programm.value.punkte.length > 0 },
      { id: 'fragen', name: 'Fragen', da: fragen.value.length > 0 },
    ].filter(({ da, name }) => da && name)
  )
  /** Lange Wörter wie „Landesjugendtreffen“ passen am Smartphone nur kleiner in eine Zeile */
  const langesWort = computed(() => (texte.value?.heroTitle ?? '').split(/[\s-]+/).some((wort) => wort.length > 14))

  return {
    texte,
    gesperrt,
    zurAnmeldung,
    zeitraum,
    fakten,
    beschreibung,
    gruende,
    programm,
    fragen,
    kontakt,
    sprungmarken,
    langesWort,
    instagram: computed(() => webadresse(texte.value?.instagramUrl)),
    facebook: computed(() => webadresse(texte.value?.facebookUrl)),
  }
}

export type MarketingInhalt = ReturnType<typeof useMarketingInhalt>
