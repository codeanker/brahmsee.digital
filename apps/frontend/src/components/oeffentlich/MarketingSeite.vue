<script setup lang="ts">
import { CalendarDaysIcon, MinusIcon, PlusIcon } from '@heroicons/vue/24/outline'
import { createReusableTemplate } from '@vueuse/core'
import { computed, defineAsyncComponent, ref } from 'vue'

import dilly from '@/assets/images/dilly_logo.webp'
import GliederungLogo from '@/components/UIComponents/GliederungLogo.vue'
import ProgrammListe from '@/components/ProgrammListe.vue'
import SanitizedHtml from '@/components/UIComponents/SanitizedHtml.vue'
import { dayjs } from '@codeanker/helpers'
import { farbklasse } from './gestaltung'
import { plaetzeText, type Marketing } from './marketing'
import { useMarketingInhalt } from './marketingInhalt'
import RundeZeichnung from './RundeZeichnung.vue'
import SeitenFuss from './SeitenFuss.vue'
import SeitenZeichnung from './SeitenZeichnung.vue'

const { seite } = defineProps<{ seite: Marketing }>()

const MarketingSeiteSchlicht = defineAsyncComponent(() => import('./MarketingSeiteSchlicht.vue'))

const inhalt = useMarketingInhalt(() => seite)
const { texte, gesperrt, zurAnmeldung, zeitraum, fakten, beschreibung, gruende, programm, fragen, kontakt, sprungmarken } = inhalt
const { langesWort, instagram, facebook } = inhalt
const zeichnung = computed(() => seite.gestaltung.zeichnung)

// Beide Fassungen zeigen dieselbe Liste
const [FragenVorlage, FragenListe] = createReusableTemplate()
const offen = ref<Record<string, boolean>>({})
const ersteFrage = computed(() => fragen.value[0]?.[1][0]?.id)
const istOffen = (id: string) => offen.value[id] ?? id === ersteFrage.value

/** Ein Bild groß, die übrigen klein darunter */
const breiteKleinerBilder = computed(() => ({ 2: 'col-span-6', 3: 'col-span-3' })[beschreibung.value.bilder.length] ?? 'col-span-2')
</script>

<template>
  <FragenVorlage>
    <template
      v-for="[kategorie, liste] in fragen"
      :key="kategorie"
    >
      <h3 class="mb-0 pb-1.5 pt-[26px] text-[15px] font-semibold leading-[22px] text-gray-600">{{ kategorie }}</h3>
      <div
        v-for="{ id, question, answer } in liste"
        :key="id"
        class="border-b border-gray-200 py-2"
      >
        <h4 class="mb-0 text-[17px] leading-[27px] seite-mobil:text-[16px] seite-mobil:leading-[25px]">
          <button
            type="button"
            class="flex min-h-11 w-full items-center justify-between gap-4 rounded-lg text-left font-semibold"
            :aria-expanded="istOffen(id)"
            :aria-controls="`antwort-${id}`"
            @click="offen[id] = !istOffen(id)"
          >
            {{ question }}
            <span class="flex size-8 shrink-0 items-center justify-center rounded-full bg-fw-hell text-fw-knopf">
              <component
                :is="istOffen(id) ? MinusIcon : PlusIcon"
                class="size-[18px] stroke-2"
              />
            </span>
          </button>
        </h4>
        <SanitizedHtml
          v-show="istOffen(id)"
          :id="`antwort-${id}`"
          class="fliesstext mb-3 mr-12 mt-1.5 text-gray-600"
          :html="answer"
        />
      </div>
    </template>
  </FragenVorlage>

  <div
    class="marketingseite hell"
    :class="farbklasse(seite.gestaltung.farbwelt)"
  >
    <MarketingSeiteSchlicht
      v-if="seite.gestaltung.seitenstil === 'SCHLICHT'"
      :seite="seite"
      :inhalt="inhalt"
    >
      <template #fragen><FragenListe /></template>
    </MarketingSeiteSchlicht>
    <div
      v-else
      class="overflow-hidden bg-white text-[16px] leading-[26px] text-gray-900 seite-mobil:leading-[25px]"
    >
      <!-- Kopfbereich. Unter dem Text bleibt Platz für die Zeichnung, ein langer Titel macht ihn höher. -->
      <div
        class="kopf himmel relative min-h-[max(900px,31.25cqw)] overflow-hidden pb-[max(485px,16.9cqw)] seite-mobil:min-h-[844px] seite-mobil:pb-[max(440px,109cqw)]"
      >
        <SeitenZeichnung
          :motiv="zeichnung"
          class="bottom-0 h-[max(900px,31.25cqw)] seite-mobil:h-[470px]"
        />
        <div class="inhalt relative pt-6 seite-mobil:px-4 seite-mobil:pt-3">
          <header
            class="mx-auto flex h-[76px] max-w-[980px] items-center justify-between gap-7 rounded-full bg-white pl-7 pr-3.5 text-[15px] shadow-[0_14px_34px_-14px_rgba(15,23,42,0.28)] seite-mobil:h-16 seite-mobil:gap-3 seite-mobil:pl-4 seite-mobil:pr-2.5"
          >
            <GliederungLogo
              :name="seite.gliederung.name"
              frei
              class="min-w-0 text-[17px] seite-mobil:text-[13px]"
            />
            <nav
              v-if="sprungmarken.length > 0"
              aria-label="Auf dieser Seite"
              class="flex min-w-0 gap-7 seite-tablet:hidden seite-mobil:hidden"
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
              class="knopf h-12 bg-fw-knopf px-6 text-[16px] text-white seite-mobil:h-11 seite-mobil:px-[22px] seite-mobil:text-[15px]"
              >Anmelden</RouterLink
            >
          </header>
          <div class="kopftext flex flex-col items-center pt-[50px] text-center seite-mobil:pt-8">
            <span
              class="inline-flex h-9 items-center gap-2 rounded-full bg-white px-4 font-semibold seite-mobil:h-8 seite-mobil:px-3.5 seite-mobil:text-[15px]"
            >
              <CalendarDaysIcon class="size-[19px] stroke-2 text-fw-knopf seite-mobil:size-[17px]" />
              <span class="seite-mobil:hidden">{{ zeitraum(true) }}</span>
              <span class="hidden seite-mobil:inline">{{ zeitraum(false) }}</span>
            </span>
            <h1
              class="mb-0 mt-[18px] max-w-[920px] hyphens-auto break-words text-[72px] font-bold leading-[76px] tracking-[-0.04em] text-fw-titel seite-mobil:mt-3.5 seite-mobil:max-w-full seite-mobil:tracking-[-0.035em]"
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
              class="mb-0 mt-3.5 max-w-[600px] text-balance text-[21px] font-medium leading-[31px] text-fw-untertitel seite-mobil:mt-3 seite-mobil:max-w-[340px] seite-mobil:text-[18px] seite-mobil:leading-[26px]"
            >
              {{ texte.heroSubtitle }}
            </p>
            <RouterLink
              v-if="!gesperrt"
              :to="zurAnmeldung"
              class="knopf mt-6 h-14 bg-fw-kopf-knopf px-7 text-[18px] text-fw-kopf-knopftext seite-mobil:mt-[18px] seite-mobil:h-[52px] seite-mobil:px-[26px] seite-mobil:text-[17px]"
              >Jetzt anmelden</RouterLink
            >
            <p
              v-else
              class="mb-0 mt-6 rounded-3xl bg-white px-6 py-3.5 text-[17px] font-semibold seite-mobil:mt-[18px]"
            >
              {{ gesperrt }}
            </p>
          </div>
        </div>
        <svg
          viewBox="0 0 1440 80"
          preserveAspectRatio="none"
          aria-hidden="true"
          class="absolute -bottom-px left-0 block h-[70px] w-full fill-fw-dunkel seite-mobil:h-[26px]"
        >
          <path d="M0 80V34C180 4 330 14 520 38C730 64 900 60 1080 34C1230 12 1350 18 1440 40V80Z" />
        </svg>
      </div>

      <section
        id="beschreibung"
        class="bg-fw-dunkel text-white"
      >
        <div class="inhalt pb-[88px] pt-[60px] seite-mobil:pb-[52px] seite-mobil:pt-9">
          <div
            class="grid items-center gap-x-20 gap-y-10 seite-tablet:grid-cols-1 seite-mobil:grid-cols-1 seite-mobil:gap-y-[26px]"
            :class="beschreibung.bilder.length > 0 ? 'grid-cols-[5fr_6fr]' : 'max-w-[760px]'"
          >
            <div class="min-w-0">
              <h2 class="abschnittstitel mb-0 text-[48px] leading-[53px] seite-mobil:text-[31px] seite-mobil:leading-[36px]">
                {{ beschreibung.titel }}
              </h2>
              <SanitizedHtml
                class="fliesstext mt-[18px] text-pretty text-[19px] leading-[31px] text-fw-dunkel-text seite-mobil:mt-2.5 seite-mobil:text-[17px] seite-mobil:leading-[27px]"
                :html="beschreibung.text"
              />
            </div>
            <div
              v-if="beschreibung.bilder.length > 0"
              class="grid grid-cols-6 gap-4 seite-mobil:gap-2.5"
              :class="
                beschreibung.bilder.length > 1
                  ? 'grid-rows-[280px_150px] seite-mobil:grid-rows-[200px_104px]'
                  : 'grid-rows-[446px] seite-mobil:grid-rows-[260px]'
              "
            >
              <img
                v-for="(bild, index) in beschreibung.bilder"
                :key="bild.url"
                :src="bild.url"
                :alt="bild.name ?? ''"
                class="size-full rounded-[20px] object-cover seite-mobil:rounded-[14px]"
                :class="index === 0 ? 'col-span-6' : breiteKleinerBilder"
              />
            </div>
          </div>
          <dl
            class="mb-0 mt-14 flex justify-between gap-6 border-t border-fw-dunkel-linie pt-9 seite-tablet:grid seite-tablet:grid-cols-2 seite-mobil:mt-[26px] seite-mobil:flex-col seite-mobil:gap-4 seite-mobil:border-0 seite-mobil:pt-0"
          >
            <div
              v-for="{ name, wert, icon } in fakten"
              :key="name"
              class="flex min-w-0 items-start gap-3.5 seite-mobil:items-center"
            >
              <span
                class="flex size-11 shrink-0 items-center justify-center rounded-xl bg-fw-dunkel-linie text-fw-dunkel-symbol"
              >
                <component
                  :is="icon"
                  class="size-[23px]"
                />
              </span>
              <div class="min-w-0">
                <dt class="text-[15px] font-normal leading-[21px] text-fw-dunkel-text">{{ name }}</dt>
                <dd class="mb-0 mt-px text-[17px] font-semibold leading-[24px]">{{ wert }}</dd>
              </div>
            </div>
          </dl>
        </div>
      </section>

      <section
        v-if="gruende.liste.length > 0"
        id="gruende"
        class="bg-fw-hell"
      >
        <div class="inhalt pb-24 pt-[88px] seite-mobil:py-[52px]">
          <div class="text-center">
            <h2 class="abschnittstitel mb-0 text-[44px] leading-[50px] seite-mobil:text-[29px] seite-mobil:leading-[34px]">
              {{ gruende.titel }}
            </h2>
            <p
              v-if="gruende.untertitel"
              class="mb-0 mt-2.5 text-[19px] leading-[29px] text-gray-700 seite-mobil:mt-2 seite-mobil:text-[16px] seite-mobil:leading-[25px]"
            >
              {{ gruende.untertitel }}
            </p>
          </div>
          <ul
            class="mb-0 mt-11 flex flex-wrap justify-center gap-6 seite-mobil:mt-6 seite-mobil:flex-col seite-mobil:gap-3.5"
          >
            <li
              v-for="grund in gruende.liste"
              :key="grund.title"
              class="flex min-w-[210px] max-w-[540px] flex-1 basis-[calc(33.333%-16px)] flex-col items-center rounded-3xl bg-white px-8 py-9 text-center seite-tablet:px-5 seite-mobil:max-w-none seite-mobil:basis-auto seite-mobil:flex-row seite-mobil:gap-4 seite-mobil:rounded-[18px] seite-mobil:p-[18px] seite-mobil:text-left"
            >
              <RundeZeichnung
                :zeichnung="grund.zeichnung"
                class="size-[132px] seite-mobil:size-[76px]"
              />
              <div class="min-w-0">
                <h3
                  class="mb-0 mt-[22px] text-[21px] font-[650] leading-[28px] tracking-[-0.01em] seite-mobil:mt-0 seite-mobil:text-[18px] seite-mobil:leading-[25px]"
                >
                  {{ grund.title }}
                </h3>
                <p
                  v-if="grund.content"
                  class="mb-0 mt-2 text-balance text-[17px] leading-[26px] text-gray-600 seite-mobil:mt-[3px] seite-mobil:text-[16px] seite-mobil:leading-[25px]"
                >
                  {{ grund.content }}
                </p>
              </div>
            </li>
          </ul>
        </div>
      </section>

      <section
        v-if="programm.punkte.length > 0"
        id="programm"
        class="bg-white"
      >
        <div class="inhalt py-[88px] seite-mobil:pb-11 seite-mobil:pt-[52px]">
          <ProgrammListe
            :punkte="programm.punkte"
            :drucken="programm.drucken"
            darstellung="gezeichnet"
          >
            <h2 class="abschnittstitel mb-0 text-[44px] leading-[50px] seite-mobil:text-[29px] seite-mobil:leading-[34px]">
              {{ programm.titel }}
            </h2>
          </ProgrammListe>
        </div>
      </section>

      <section
        v-if="fragen.length > 0"
        id="fragen"
        class="himmel relative overflow-hidden"
      >
        <SeitenZeichnung
          motiv="WOLKEN"
          class="top-0 h-[max(560px,19.45cqw)] seite-mobil:h-[98px]"
        />
        <SeitenZeichnung
          motiv="STREIFEN"
          class="bottom-0 h-[max(230px,8cqw)] seite-mobil:h-[165px]"
        />
        <div class="inhalt relative pb-[178px] pt-[88px] seite-mobil:px-4 seite-mobil:pb-[150px] seite-mobil:pt-[52px]">
          <div
            class="mx-auto max-w-[760px] rounded-[28px] bg-white px-14 pb-10 pt-12 text-[17px] leading-[27px] seite-mobil:rounded-3xl seite-mobil:px-5 seite-mobil:pb-[22px] seite-mobil:pt-[30px] seite-mobil:text-[16px] seite-mobil:leading-[25px]"
          >
            <h2
              class="abschnittstitel mb-0 text-center text-[40px] leading-[46px] seite-mobil:text-[27px] seite-mobil:leading-[33px]"
            >
              Häufig gestellte Fragen
            </h2>
            <FragenListe />
            <p
              v-if="kontakt.email"
              class="mb-0 mt-6 text-gray-600 seite-mobil:mt-[18px]"
            >
              Deine Frage fehlt?
              <a
                :href="kontakt.email.href"
                class="verweis whitespace-nowrap"
                >Schreib uns eine E-Mail</a
              >
            </p>
          </div>
        </div>
      </section>

      <section
        v-if="!gesperrt"
        class="nacht himmel relative h-[max(880px,31.25cqw)] overflow-hidden text-white seite-mobil:h-[720px]"
      >
        <SeitenZeichnung
          :motiv="zeichnung"
          class="bottom-0 h-full seite-mobil:h-[455px]"
        />
        <div class="inhalt relative flex flex-col items-center pt-16 text-center seite-mobil:pt-11">
          <img
            :src="dilly"
            alt=""
            class="size-[92px] seite-mobil:size-[76px]"
          />
          <h2
            class="abschnittstitel mb-0 mt-3.5 text-[52px] leading-[58px] seite-mobil:mt-3 seite-mobil:text-[31px] seite-mobil:leading-[37px]"
          >
            {{ plaetzeText(seite.freiePlaetze) }}
          </h2>
          <p
            class="mb-[22px] mt-2 text-[19px] leading-[29px] text-fw-untertitel seite-mobil:mb-[18px] seite-mobil:mt-1.5 seite-mobil:text-[16px] seite-mobil:leading-[25px]"
          >
            Anmelden kannst du bis zum {{ dayjs(seite.meldeschluss).format('D. MMMM') }}.
          </p>
          <RouterLink
            :to="zurAnmeldung"
            class="knopf h-14 bg-white px-7 text-[18px] text-gray-900 seite-mobil:h-[52px] seite-mobil:px-[26px] seite-mobil:text-[17px]"
            >Jetzt anmelden</RouterLink
          >
        </div>
      </section>

      <div class="inhalt pb-8 pt-11 seite-mobil:pb-9 seite-mobil:pt-8 seite-mobil:text-[15px] seite-mobil:leading-[22px]">
        <div
          class="flex items-center justify-between gap-8 pb-8 seite-mobil:flex-col seite-mobil:items-start seite-mobil:gap-5 seite-mobil:pb-5"
        >
          <GliederungLogo
            :name="seite.gliederung.name"
            frei
            class="max-w-full shrink-0 text-[21px] seite-mobil:text-[16px]"
          />
          <div
            v-if="kontakt.email || kontakt.telefon"
            class="text-right seite-mobil:text-left"
          >
            <b class="block font-semibold">Fragen zur Anmeldung?</b>
            <span class="text-gray-600">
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
            </span>
          </div>
        </div>
        <SeitenFuss
          class="border-t border-gray-200 pt-6"
          :instagram="instagram"
          :facebook="facebook"
        />
      </div>
    </div>
  </div>
</template>

<style lang="scss">
@use './marketing.scss';
</style>
