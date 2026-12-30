<script setup lang="ts">
import { BanknotesIcon, CalendarDaysIcon, HomeModernIcon, MapPinIcon, UsersIcon, WrenchScrewdriverIcon } from '@heroicons/vue/24/outline'

import { computed } from 'vue'

import steg from '@/assets/images/steg.webp'
import InfoZeile from '@/components/ticket/InfoZeile.vue'
import type { OeffentlicheAusschreibung } from '@/composables/useOeffentlicheAusschreibung'
import { formatZeitraum } from '@/helpers/formatZeitraum'
import { dayjs, formatCurrency } from '@codeanker/helpers'
import { plaetzeText } from './marketing'

const { ausschreibung } = defineProps<{ ausschreibung: OeffentlicheAusschreibung }>()
const crew = computed(() => ausschreibung.type === 'CREW')
</script>

<template>
  <aside
    class="flex flex-col gap-4"
    aria-label="Zur Veranstaltung"
  >
    <section class="overflow-hidden rounded-[14px] border border-gray-200 bg-white dark:border-gray-700 dark:bg-dark-primary">
      <img
        :src="steg"
        alt="Steg am Brahmsee"
        class="h-[150px] w-full object-cover"
      />
      <div class="px-5 py-[18px]">
        <h2 class="mb-3 text-[18px] font-[650] leading-6">{{ crew ? `Crew beim ${ausschreibung.veranstaltung.name}` : ausschreibung.veranstaltung.name }}</h2>
        <ul class="flex flex-col gap-3 text-[14px] leading-5">
          <InfoZeile :icon="CalendarDaysIcon">{{
            formatZeitraum(ausschreibung.veranstaltung.beginn, ausschreibung.veranstaltung.ende)
          }}</InfoZeile>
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
            {{ formatCurrency(ausschreibung.teilnahmegebuehr)
            }}{{ ausschreibung.veranstaltung._count.mahlzeiten > 0 ? ' mit Verpflegung' : '' }}
          </InfoZeile>
          <InfoZeile
            v-if="!crew"
            :icon="UsersIcon"
            >{{ plaetzeText(ausschreibung.freiePlaetze) }}</InfoZeile>
        </ul>
      </div>
    </section>
    <p
      v-if="ausschreibung.landingSettings?.faqEmail"
      class="mb-0 text-[14px] text-slate-600 dark:text-gray-400"
    >
      Fragen? Schreib an
      <a
        :href="`mailto:${ausschreibung.landingSettings.faqEmail}`"
        class="link"
        >{{ ausschreibung.landingSettings.faqEmail }}</a
      >
    </p>
  </aside>
</template>
