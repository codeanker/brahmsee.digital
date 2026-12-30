<script setup lang="ts">
import { CheckIcon, MinusIcon, PlusIcon } from '@heroicons/vue/24/outline'
import { computed, ref } from 'vue'

import abend from '@/assets/images/abend.webp'
import dilly from '@/assets/images/dilly_logo.webp'
import steg from '@/assets/images/steg.webp'
import tipi from '@/assets/images/tipi.webp'
import zelt from '@/assets/images/zelt.webp'
import GliederungLogo from '@/components/UIComponents/GliederungLogo.vue'
import SanitizedHtml from '@/components/UIComponents/SanitizedHtml.vue'
import { formatZeitraum } from '@/helpers/formatZeitraum'
import { dayjs, formatCent } from '@codeanker/helpers'
import { anmeldungGesperrt, plaetzeText, type Marketing } from './marketing'
import SeitenFuss from './SeitenFuss.vue'

const props = defineProps<{ seite: Marketing }>()

/** Solange eine Gliederung keine eigenen Bilder hat */
const standardbilder = [
  { url: tipi, name: 'Tipi zwischen Bäumen, von oben gesehen' },
  { url: steg, name: 'Steg und Badestelle am Brahmsee' },
  { url: zelt, name: 'Zelte auf dem Platz' },
  { url: abend, name: 'Sonnenuntergang am Seeufer' },
]
const texte = computed(() => props.seite.landingSettings)
const spalten = computed(() => {
  const bilder = props.seite.heroImages.length > 0 ? props.seite.heroImages : standardbilder
  return [0, 1].map((spalte) => bilder.filter((_, index) => index % 2 === spalte))
})
const gesperrt = computed(() => anmeldungGesperrt(props.seite))
const anmeldung = computed(() => ({
  name: 'Public Anmeldung',
  params: { unterveranstaltungId: props.seite.id },
}))
const fakten = computed(() => {
  const { veranstaltung, teilnahmegebuehr } = props.seite
  const beitrag = formatCent(teilnahmegebuehr)
  const liste: [name: string, wert: string | null | undefined][] = [
    ['Wann', formatZeitraum(veranstaltung.beginn, veranstaltung.ende)],
    ['Wo', veranstaltung.ort?.name],
    ['Für wen', veranstaltung.zielgruppe],
    ['Beitrag', veranstaltung._count.mahlzeiten > 0 ? `${beitrag}, Essen inklusive` : beitrag],
  ]
  return liste.filter(([, wert]) => !!wert)
})
const gruende = computed(() => (texte.value?.miscellaneousVisible ? texte.value.miscellaneousItems : []))
const fragen = computed(() => (texte.value?.faqVisible ? Object.values(props.seite.faqs).flat() : []))
const kontakt = computed(() => {
  const { kontaktTelefon } = props.seite
  const email = texte.value?.faqEmail
  return [
    ...(email ? [{ href: `mailto:${email}`, text: email }] : []),
    ...(kontaktTelefon ? [{ href: `tel:${kontaktTelefon.replaceAll(' ', '')}`, text: kontaktTelefon }] : []),
  ]
})
/** Die erste Antwort steht offen da, damit man sieht, dass sich etwas aufklappen lässt */
const offen = ref<Record<string, boolean>>({})
const istOffen = (id: string, index: number) => offen.value[id] ?? index === 0

/** Nur Webadressen, keine anderen Verweise aus gespeichertem Text */
const webadresse = (url?: string | null) => (url && /^https?:\/\//i.test(url) ? url : undefined)
</script>

<template>
  <div class="overflow-hidden bg-white text-[16px] leading-[26px] text-slate-900 dark:bg-dark-primary dark:text-gray-200">
    <div class="raster relative">
      <div
        aria-hidden="true"
        class="schein absolute rounded-full"
      />
      <div class="inhalt relative max-lg:flex max-lg:flex-col max-lg:pb-10">
        <header class="flex items-center justify-between py-7 max-lg:pb-[30px]">
          <GliederungLogo
            :name="seite.gliederung.name"
            gross
          />
          <RouterLink
            v-if="!gesperrt"
            :to="anmeldung"
            class="py-2.5 font-semibold hover:underline"
            >Anmelden →</RouterLink
          >
        </header>
        <div class="flex gap-14 max-lg:flex-col max-lg:gap-5 lg:items-center lg:pb-[84px] lg:pt-11">
          <div class="flex min-w-0 flex-1 flex-col items-start gap-5 lg:gap-[26px]">
            <div class="flex flex-wrap items-center gap-x-[18px] gap-y-2.5 text-[15px]">
              <span
                class="inline-flex h-8 items-center rounded-full bg-primary-50 px-[13px] font-semibold text-primary-800 ring-1 ring-inset ring-primary-200 dark:bg-primary-950 dark:text-primary-300 dark:ring-primary-800"
                >{{ dayjs(seite.veranstaltung.beginn).format('DD.MM.') }} bis
                {{ dayjs(seite.veranstaltung.ende).format('DD.MM.YY') }}</span
              >
              <span
                v-if="!gesperrt"
                class="text-slate-600 dark:text-gray-400 max-lg:hidden"
                >Meldeschluss am {{ dayjs(seite.meldeschluss).format('DD.MM.YY') }}</span
              >
            </div>
            <h1
              class="mb-0 max-w-full text-balance break-words text-[46px] font-[450] leading-[49px] tracking-[-0.035em] lg:text-[72px] lg:leading-[76px]"
            >
              {{ texte?.heroTitle }}
            </h1>
            <p
              class="mb-0 max-w-[460px] text-[18px] font-medium leading-[27px] text-slate-600 dark:text-gray-400 lg:text-[20px] lg:leading-[31px]"
            >
              {{ texte?.heroSubtitle }}
            </p>
            <RouterLink
              v-if="!gesperrt"
              :to="anmeldung"
              class="knopf border-primary-700 bg-primary-700 text-white hover:bg-primary-800"
              >Anmelden →</RouterLink
            >
            <p
              v-else
              class="mb-0 rounded-lg bg-slate-100 px-[18px] py-3 dark:bg-slate-800"
            >
              {{ gesperrt }}
            </p>
            <p
              v-if="!gesperrt"
              class="mb-0 self-center text-[15px] text-slate-600 dark:text-gray-400 lg:hidden"
            >
              {{ plaetzeText(seite.freiePlaetze).replace(' frei', '') }}, Meldeschluss
              {{ dayjs(seite.meldeschluss).format('D. MMMM') }}
            </p>
          </div>
          <div class="grid min-w-0 flex-1 grid-cols-2 items-start gap-3.5 lg:gap-[26px]">
            <div
              v-for="(bilder, spalte) in spalten"
              :key="spalte"
              class="flex flex-col gap-3.5 lg:gap-[26px]"
              :class="{ 'pt-7 lg:pt-[70px]': spalte === 0 && spalten[1].length > 0 }"
            >
              <img
                v-for="bild in bilder"
                :key="bild.url"
                :src="bild.url"
                :alt="bild.name ?? ''"
                class="aspect-square w-full rounded-xl object-cover shadow-[0_20px_25px_-5px_rgba(0,0,0,0.14)]"
              />
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="border-y border-gray-200 bg-slate-50 dark:border-gray-700 dark:bg-slate-900">
      <dl class="inhalt mb-0 grid gap-x-7 max-lg:divide-y max-lg:divide-gray-200 max-lg:py-2 max-lg:dark:divide-gray-700 lg:grid-cols-4 lg:py-[30px]">
        <div
          v-for="[name, wert] in fakten"
          :key="name"
          class="max-lg:flex max-lg:justify-between max-lg:gap-4 max-lg:py-[13px]"
        >
          <dt class="font-normal text-slate-600 dark:text-gray-400 lg:text-[15px]">{{ name }}</dt>
          <dd class="mb-0 font-semibold max-lg:text-right lg:mt-0.5 lg:text-[19px] lg:leading-[27px]">{{ wert }}</dd>
        </div>
      </dl>
    </div>

    <section class="inhalt grid gap-x-[72px] gap-y-7 py-11 lg:grid-cols-2 lg:py-[88px]">
      <div>
        <h2
          class="mb-2 text-balance text-[29px] font-semibold leading-9 tracking-[-0.025em] lg:mb-4 lg:text-[40px] lg:leading-[46px]"
        >
          {{ texte?.eventDetailsTitle }}
        </h2>
        <SanitizedHtml
          class="fliesstext max-lg:text-[17px] max-lg:leading-[27px] lg:text-[18px] lg:leading-[29px]"
          :html="texte?.eventDetailsContent"
        />
      </div>
      <ul
        v-if="gruende.length > 0"
        class="flex flex-col gap-6"
      >
        <li
          v-for="grund in gruende"
          :key="grund.title"
          class="flex gap-3.5"
        >
          <CheckIcon class="mt-0.5 size-5 shrink-0 stroke-2 text-primary-700 dark:text-primary-400" />
          <div>
            <h3 class="mb-0 text-[17px] font-semibold leading-[26px]">{{ grund.title }}</h3>
            <p class="mb-0 mt-0.5 text-slate-600 dark:text-gray-400">{{ grund.content }}</p>
          </div>
        </li>
      </ul>
    </section>

    <section
      v-if="fragen.length > 0"
      class="inhalt pb-11 lg:pb-[88px]"
    >
      <div class="max-w-[840px]">
        <h2 class="mb-3.5 text-[25px] font-semibold leading-8 tracking-[-0.02em] lg:mb-[22px] lg:text-[32px] lg:leading-10">
          Häufig gestellte Fragen
        </h2>
        <div
          v-for="({ id, question, answer }, index) in fragen"
          :key="id"
          class="border-t border-gray-200 py-[18px] dark:border-gray-700"
        >
          <h3 class="mb-0 text-[16px] leading-[26px]">
            <button
              type="button"
              class="flex min-h-7 w-full items-center justify-between gap-5 text-left font-semibold"
              :aria-expanded="istOffen(id, index)"
              :aria-controls="`antwort-${id}`"
              @click="offen[id] = !istOffen(id, index)"
            >
              {{ question }}
              <component
                :is="istOffen(id, index) ? MinusIcon : PlusIcon"
                class="size-[22px] shrink-0"
              />
            </button>
          </h3>
          <div
            v-show="istOffen(id, index)"
            :id="`antwort-${id}`"
          >
            <SanitizedHtml
              class="fliesstext mr-10 mt-2 text-slate-600 dark:text-gray-400"
              :html="answer"
            />
          </div>
        </div>
      </div>
    </section>

    <section
      v-if="kontakt.length > 0"
      class="inhalt pb-11 lg:pb-[88px]"
    >
      <h2 class="mb-1.5 text-[20px] font-semibold leading-7">{{ fragen.length > 0 ? 'Deine Frage fehlt?' : 'Noch Fragen?' }}</h2>
      <p class="mb-0 text-slate-600 dark:text-gray-400">
        {{ seite.kontaktName ? `${seite.kontaktName} hilft dir weiter:` : 'Melde dich bei uns:' }}
        <template
          v-for="({ href, text }, index) in kontakt"
          :key="href"
        >
          {{ index > 0 ? ' oder ' : '' }}
          <a
            :href="href"
            class="link font-semibold"
            >{{ text }}</a
          >
        </template>
      </p>
    </section>

    <section
      v-if="!gesperrt"
      class="inhalt pb-10 lg:pb-14"
    >
      <div
        class="flex items-center gap-x-8 gap-y-3 rounded-[20px] bg-primary-900 px-[22px] py-[26px] text-white max-lg:flex-col max-lg:text-center lg:px-11 lg:py-10"
      >
        <img
          :src="dilly"
          alt=""
          class="size-[84px] lg:size-24"
        />
        <div class="grow">
          <h2 class="mb-0 text-[24px] font-semibold leading-8 tracking-[-0.015em] lg:text-[28px] lg:leading-9">
            {{ plaetzeText(seite.freiePlaetze) }}
          </h2>
          <p class="mb-0 text-primary-100 max-lg:hidden">
            Anmelden kannst du bis zum {{ dayjs(seite.meldeschluss).format('D. MMMM') }}.
          </p>
        </div>
        <RouterLink
          :to="anmeldung"
          class="knopf border-white bg-white text-primary-900 hover:bg-primary-50"
          >Anmelden →</RouterLink
        >
      </div>
    </section>

    <div class="inhalt pb-9">
      <SeitenFuss
        :instagram="webadresse(texte?.instagramUrl)"
        :facebook="webadresse(texte?.facebookUrl)"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.inhalt {
  @apply mx-auto max-w-[1200px] px-5 lg:px-8;
}

.knopf {
  @apply inline-flex h-[52px] w-full items-center justify-center rounded-lg border px-[18px] text-[16px] font-[550] lg:h-[50px] lg:w-auto;
}

.raster {
  --linie: rgb(226 232 240 / 0.7);
  background-image:
    linear-gradient(to right, var(--linie) 1px, transparent 1px),
    linear-gradient(to bottom, var(--linie) 1px, transparent 1px);
  background-size: 130px 130px;

  @media (min-width: 1024px) {
    background-size: 200px 200px;
  }
}

.dark .raster {
  --linie: rgb(30 41 59 / 0.6);
}

.schein {
  right: -160px;
  top: -100px;
  width: 460px;
  height: 460px;
  background: radial-gradient(closest-side, rgb(74 222 128 / 0.38), rgb(74 222 128 / 0));

  @media (min-width: 1024px) {
    right: -60px;
    top: -120px;
    width: 760px;
    height: 620px;
  }
}

.dark .schein {
  opacity: 0.4;
}

.fliesstext :deep() {
  p,
  ul,
  ol {
    @apply mb-3 last:mb-0;
  }

  ul {
    @apply list-disc pl-6;
  }

  ol {
    @apply list-decimal pl-6;
  }

  a {
    @apply text-primary-700 underline dark:text-primary-400;
  }

  h1,
  h2,
  h3 {
    @apply mb-2 mt-5 text-[20px] font-semibold first:mt-0;
  }

  img {
    @apply rounded-xl;
  }
}
</style>
