<script setup lang="ts">
import { computed } from 'vue'

import GliederungLogo from '@/components/UIComponents/GliederungLogo.vue'
import ProgrammListe from '@/components/ProgrammListe.vue'
import SanitizedHtml from '@/components/UIComponents/SanitizedHtml.vue'
import { dayjs } from '@codeanker/helpers'
import { plaetzeText, type Marketing } from './marketing'
import type { MarketingInhalt } from './marketingInhalt'
import SeitenFuss from './SeitenFuss.vue'

const { seite, inhalt } = defineProps<{ seite: Marketing; inhalt: MarketingInhalt }>()

const { texte, gesperrt, zurAnmeldung, zeitraum, fakten, beschreibung, gruende, programm, fragen, kontakt, sprungmarken } = inhalt
const { langesWort, instagram, facebook } = inhalt
const grossesBild = computed(() => beschreibung.value.bilder[0])
const weitereBilder = computed(() => beschreibung.value.bilder.slice(1))
const meldeschluss = computed(() => dayjs(seite.meldeschluss).format('D. MMMM'))
</script>

<template>
  <!-- Fotos auf weißem Grund. Von der Farbwelt kommen nur die Farben für Knöpfe, Links und helle Flächen. -->
  <div class="overflow-hidden bg-white text-[16px] leading-[26px] text-gray-900 seite-mobil:leading-[25px]">
    <div class="border-b border-gray-200">
      <header
        class="inhalt flex h-[88px] items-center justify-between gap-7 text-[15px] seite-mobil:h-[72px] seite-mobil:gap-3"
      >
        <GliederungLogo
          :name="seite.gliederung.name"
          frei
          class="min-w-0 text-[19px] seite-mobil:text-[14px]"
        />
        <nav
          v-if="sprungmarken.length > 0"
          aria-label="Auf dieser Seite"
          class="flex min-w-0 gap-8 seite-tablet:hidden seite-mobil:hidden"
        >
          <a
            v-for="{ id, name } in sprungmarken"
            :key="id"
            :href="`#${id}`"
            class="min-w-0 truncate font-medium text-gray-700 hover:text-fw-knopf hover:underline"
            >{{ name }}</a
          >
        </nav>
        <RouterLink
          v-if="!gesperrt"
          :to="zurAnmeldung"
          class="knopf h-[46px] bg-fw-knopf px-[23px] text-[16px] text-white seite-mobil:h-11 seite-mobil:text-[15px]"
          >Anmelden</RouterLink
        >
      </header>
    </div>

    <div
      class="inhalt grid items-center gap-[72px] pt-[72px] seite-tablet:grid-cols-1 seite-tablet:gap-10 seite-mobil:grid-cols-1 seite-mobil:gap-6 seite-mobil:pt-8"
      :class="{ 'grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]': grossesBild }"
    >
      <div class="kopftext min-w-0">
        <p class="mb-0 text-[17px] font-semibold text-fw-knopf seite-mobil:text-[16px]">{{ zeitraum(true) }}</p>
        <h1
          class="mb-0 mt-3.5 hyphens-auto break-words text-[68px] font-[650] leading-[72px] tracking-[-0.04em] seite-mobil:mt-2 seite-mobil:tracking-[-0.035em]"
          :class="
            langesWort
              ? 'seite-mobil:text-[36px] seite-mobil:leading-[40px]'
              : 'text-balance seite-mobil:text-[44px] seite-mobil:leading-[47px]'
          "
        >
          {{ texte?.heroTitle }}
        </h1>
        <p
          v-if="texte?.heroSubtitle"
          class="mb-0 mt-[18px] text-[21px] leading-[32px] text-gray-600 seite-mobil:mt-3 seite-mobil:text-[18px] seite-mobil:leading-[27px]"
        >
          {{ texte.heroSubtitle }}
        </p>
        <div class="mt-7 flex items-center gap-5 seite-mobil:mt-[22px] seite-mobil:flex-col seite-mobil:items-stretch seite-mobil:gap-2.5">
          <template v-if="!gesperrt">
            <RouterLink
              :to="zurAnmeldung"
              class="knopf h-14 bg-fw-knopf px-7 text-[18px] text-white seite-mobil:h-[52px] seite-mobil:text-[17px]"
              >Jetzt anmelden</RouterLink
            >
            <p class="mb-0 leading-[23px] text-gray-600 seite-mobil:text-center seite-mobil:text-[15px]">
              {{ plaetzeText(seite.freiePlaetze) }}<span class="hidden seite-mobil:inline">, </span>
              <br class="seite-mobil:hidden" />Meldeschluss {{ meldeschluss }}
            </p>
          </template>
          <p
            v-else
            class="mb-0 rounded-2xl bg-fw-hell px-5 py-3.5 text-[17px] font-semibold"
          >
            {{ gesperrt }}
          </p>
        </div>
      </div>
      <img
        v-if="grossesBild"
        :src="grossesBild.url"
        :alt="grossesBild.name ?? ''"
        class="h-[480px] w-full rounded-[20px] object-cover seite-mobil:h-60 seite-mobil:rounded-2xl"
      />
    </div>

    <div class="inhalt pt-16 seite-mobil:pt-7">
      <dl
        class="mb-0 flex justify-between gap-6 border-y border-gray-200 py-[26px] seite-tablet:grid seite-tablet:grid-cols-2 seite-mobil:flex-col seite-mobil:gap-0 seite-mobil:divide-y seite-mobil:divide-gray-200 seite-mobil:border-b-0 seite-mobil:py-0"
      >
        <div
          v-for="{ name, wert } in fakten"
          :key="name"
          class="min-w-0 seite-mobil:flex seite-mobil:justify-between seite-mobil:gap-4 seite-mobil:py-[13px]"
        >
          <dt class="text-[15px] font-normal leading-[21px] text-gray-600 seite-mobil:leading-[25px]">{{ name }}</dt>
          <dd
            class="mb-0 mt-0.5 text-[18px] font-semibold leading-[25px] seite-mobil:mt-0 seite-mobil:text-right seite-mobil:text-[17px]"
          >
            {{ wert }}
          </dd>
        </div>
      </dl>
    </div>

    <section
      v-if="beschreibung.text || weitereBilder.length > 0"
      id="beschreibung"
      class="inhalt zweispaltig pt-[88px] seite-mobil:pt-11"
    >
      <h2 class="titel">{{ beschreibung.titel }}</h2>
      <div class="min-w-0">
        <SanitizedHtml
          class="fliesstext text-pretty text-[20px] leading-[32px] text-gray-700 seite-mobil:text-[17px] seite-mobil:leading-[27px]"
          :html="beschreibung.text"
        />
        <div
          v-if="weitereBilder.length > 0"
          class="mt-9 flex gap-4 seite-mobil:mt-[22px] seite-mobil:flex-wrap seite-mobil:gap-2.5"
        >
          <img
            v-for="bild in weitereBilder"
            :key="bild.url"
            :src="bild.url"
            :alt="bild.name ?? ''"
            class="h-[210px] min-w-0 flex-1 basis-0 rounded-[20px] object-cover seite-mobil:h-[150px] seite-mobil:basis-[calc(50%-5px)] seite-mobil:rounded-2xl"
          />
        </div>
      </div>
    </section>

    <section
      v-if="gruende.liste.length > 0"
      id="gruende"
      class="inhalt pt-24 seite-mobil:pt-12"
    >
      <h2 class="titel">{{ gruende.titel }}</h2>
      <p
        v-if="gruende.untertitel"
        class="mb-0 mt-2.5 text-[19px] leading-[29px] text-gray-600 seite-mobil:mt-1.5 seite-mobil:text-[16px] seite-mobil:leading-[25px]"
      >
        {{ gruende.untertitel }}
      </p>
      <ul class="mb-0 mt-9 grid grid-cols-3 gap-10 seite-tablet:gap-6 seite-mobil:mt-3.5 seite-mobil:grid-cols-1 seite-mobil:gap-0">
        <li
          v-for="grund in gruende.liste"
          :key="grund.title"
          class="min-w-0 border-t-2 border-gray-900 pt-5 seite-mobil:border-t seite-mobil:border-gray-200 seite-mobil:py-[18px]"
        >
          <h3 class="mb-0 break-words text-[21px] font-semibold leading-[28px] seite-mobil:text-[18px] seite-mobil:leading-[25px]">
            {{ grund.title }}
          </h3>
          <p
            v-if="grund.content"
            class="mb-0 mt-2 text-pretty text-[17px] leading-[27px] text-gray-600 seite-mobil:mt-[3px] seite-mobil:text-[16px] seite-mobil:leading-[25px]"
          >
            {{ grund.content }}
          </p>
        </li>
      </ul>
    </section>

    <section
      v-if="programm.punkte.length > 0"
      id="programm"
      class="inhalt pt-24 seite-mobil:pt-12"
    >
      <ProgrammListe
        :punkte="programm.punkte"
        :drucken="programm.drucken"
        darstellung="schlicht"
      >
        <h2 class="titel">{{ programm.titel }}</h2>
      </ProgrammListe>
    </section>

    <section
      v-if="fragen.length > 0"
      id="fragen"
      class="inhalt zweispaltig grid-rows-[auto_1fr] !gap-y-[18px] pt-24 seite-tablet:grid-rows-none seite-mobil:grid-rows-none seite-mobil:pt-11"
    >
      <h2 class="titel">Häufig gestellte Fragen</h2>
      <!-- Am Desktop links unter der Überschrift, einspaltig nach den Fragen -->
      <p
        v-if="kontakt.email"
        class="mb-0 text-gray-600 seite-tablet:order-last seite-mobil:order-last"
      >
        Deine Frage fehlt? <br class="seite-tablet:hidden seite-mobil:hidden" />
        <a
          :href="kontakt.email.href"
          class="verweis whitespace-nowrap"
          >Schreib uns eine E-Mail</a
        >
      </p>
      <div class="col-start-2 row-span-2 row-start-1 -mt-5 min-w-0 seite-tablet:col-start-1 seite-tablet:row-auto seite-mobil:col-start-1 seite-mobil:row-auto">
        <slot name="fragen" />
      </div>
    </section>

    <section
      v-if="!gesperrt"
      class="mt-24 border-y border-gray-200 bg-gray-50 seite-mobil:mt-12"
    >
      <div
        class="inhalt flex items-center justify-between gap-8 py-[52px] seite-mobil:flex-col seite-mobil:items-stretch seite-mobil:gap-[18px] seite-mobil:py-9"
      >
        <div>
          <h2 class="abschnittstitel mb-0 text-[36px] font-[650] leading-[42px] seite-mobil:text-[27px] seite-mobil:leading-[33px]">
            {{ plaetzeText(seite.freiePlaetze) }}
          </h2>
          <p class="mb-0 mt-1.5 text-[18px] leading-[28px] text-gray-600 seite-mobil:text-[16px] seite-mobil:leading-[25px]">
            Anmelden kannst du bis zum {{ meldeschluss }}.
          </p>
        </div>
        <RouterLink
          :to="zurAnmeldung"
          class="knopf h-14 bg-fw-knopf px-7 text-[18px] text-white seite-mobil:h-[52px] seite-mobil:text-[17px]"
          >Jetzt anmelden</RouterLink
        >
      </div>
    </section>

    <div class="inhalt py-8">
      <p
        v-if="kontakt.email || kontakt.telefon"
        class="mb-6 text-gray-600"
      >
        <b class="font-semibold text-gray-900 seite-mobil:block">Fragen zur Anmeldung?</b>
        {{ kontakt.name ? `${kontakt.name} hilft dir weiter:` : 'Melde dich bei uns:' }}
        <template
          v-for="(weg, index) in [kontakt.email, kontakt.telefon].filter((eintrag) => !!eintrag)"
          :key="weg.href"
        >
          {{ index > 0 ? ' oder ' : '' }}
          <a
            :href="weg.href"
            class="verweis"
            >{{ weg.text }}</a
          >
        </template>
      </p>
      <SeitenFuss
        :instagram="instagram"
        :facebook="facebook"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.titel {
  @apply mb-0 hyphens-auto text-balance break-words text-[40px] font-[650] leading-[46px] tracking-[-0.03em] seite-mobil:text-[27px] seite-mobil:leading-[33px];
}

.zweispaltig {
  @apply grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] gap-[72px] seite-tablet:grid-cols-1 seite-tablet:gap-8 seite-mobil:grid-cols-1 seite-mobil:gap-3.5;
}
</style>
