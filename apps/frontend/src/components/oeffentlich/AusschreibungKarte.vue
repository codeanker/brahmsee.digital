<script setup lang="ts">
import {
  BanknotesIcon,
  CalendarDaysIcon,
  ChevronDownIcon,
  HomeModernIcon,
  MapPinIcon,
  UsersIcon,
  WrenchScrewdriverIcon,
} from '@heroicons/vue/24/outline'
import { computed } from 'vue'

import InfoZeile from '@/components/ticket/InfoZeile.vue'
import { useBildschirm } from '@/composables/useBildschirm'
import type { OeffentlicheAusschreibung } from '@/composables/useOeffentlicheAusschreibung'
import { formatZeitraum } from '@/helpers/formatZeitraum'
import { dayjs, formatCent } from '@codeanker/helpers'
import { kachel } from './gestaltung'
import { plaetzeText } from './marketing'

const { ausschreibung } = defineProps<{ ausschreibung: OeffentlicheAusschreibung }>()

const { istSmartphone, istTablet } = useBildschirm()
const crew = computed(() => ausschreibung.type === 'CREW')
const gezeichnet = computed(() => ausschreibung.gestaltung.seitenstil === 'GEZEICHNET')
const name = computed(() =>
  crew.value ? `Crew beim ${ausschreibung.veranstaltung.name}` : ausschreibung.veranstaltung.name
)
const zeitraum = computed(() => formatZeitraum(ausschreibung.veranstaltung.beginn, ausschreibung.veranstaltung.ende))
/** Schlichte Seiten zeigen das große Foto der Marketingseite, sofern es eins gibt */
const bild = computed(() =>
  gezeichnet.value ? { url: kachel(ausschreibung.gestaltung), name: '' } : ausschreibung.heroImages[0]
)
</script>

<template>
  <aside aria-label="Zur Veranstaltung">
    <!-- Ab 1024 px offen neben dem Formular, darunter zum Aufklappen -->
    <component
      :is="istSmartphone || istTablet ? 'details' : 'div'"
      class="group overflow-hidden bg-white"
      :class="
        istSmartphone
          ? 'rounded-xl border border-gray-200'
          : gezeichnet
            ? 'rounded-3xl shadow-[0_18px_44px_-22px_rgba(15,23,42,0.35)]'
            : 'rounded-2xl border border-gray-200'
      "
    >
      <summary
        v-if="istSmartphone || istTablet"
        class="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 max-md:px-3.5 max-md:py-2.5 [&::-webkit-details-marker]:hidden"
      >
        <span class="min-w-0">
          <b class="block truncate font-semibold">{{ name }}</b>
          <span class="text-gray-600">{{ zeitraum }}</span>
        </span>
        <ChevronDownIcon class="size-5 shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      <img
        v-else-if="bild"
        :src="bild.url"
        :alt="bild.name ?? ''"
        class="block w-full"
        :class="{ 'h-[150px] object-cover': !gezeichnet }"
      />
      <div
        class="flex flex-col gap-3 px-5 py-[18px]"
        :class="{ 'border-t border-gray-200 max-md:px-3.5': istSmartphone || istTablet }"
      >
        <h2
          v-if="!istSmartphone && !istTablet"
          class="mb-0 text-[18px] font-[650] leading-[24px]"
        >
          {{ name }}
        </h2>
        <ul class="flex flex-col gap-3 text-[14px] leading-[20px]">
          <InfoZeile
            v-if="!istSmartphone && !istTablet"
            :icon="CalendarDaysIcon"
            >{{ zeitraum }}</InfoZeile
          >
          <InfoZeile
            v-if="crew && ausschreibung.veranstaltung.aufbauBeginn"
            :icon="WrenchScrewdriverIcon"
            >Aufbau ab {{ dayjs(ausschreibung.veranstaltung.aufbauBeginn).format('dddd, D. MMMM') }}</InfoZeile
          >
          <InfoZeile
            v-if="ausschreibung.veranstaltung.ort"
            :icon="MapPinIcon"
            >{{ ausschreibung.veranstaltung.ort.name }}</InfoZeile
          >
          <InfoZeile
            v-if="crew && ausschreibung.teilnahmegebuehr === 0"
            :icon="HomeModernIcon"
            >{{ ausschreibung.mahlzeiten.length > 0 ? 'Unterkunft und Verpflegung frei' : 'Unterkunft frei' }}</InfoZeile
          >
          <InfoZeile
            v-else
            :icon="BanknotesIcon"
          >
            {{ formatCent(ausschreibung.teilnahmegebuehr)
            }}{{ ausschreibung.veranstaltung._count.mahlzeiten > 0 ? ' mit Verpflegung' : '' }}
          </InfoZeile>
          <InfoZeile
            v-if="!crew"
            :icon="UsersIcon"
            >{{ plaetzeText(ausschreibung.freiePlaetze) }}</InfoZeile
          >
        </ul>
      </div>
      <p
        v-if="ausschreibung.landingSettings?.faqEmail"
        class="mb-0 border-t border-gray-200 px-5 py-4 text-[14px] text-gray-600 max-md:px-3.5"
      >
        Fragen? Schreib an
        <a
          :href="`mailto:${ausschreibung.landingSettings.faqEmail}`"
          class="link break-words font-semibold"
          >{{ ausschreibung.landingSettings.faqEmail }}</a
        >
      </p>
    </component>
  </aside>
</template>
