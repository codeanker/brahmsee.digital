<script setup lang="ts">
import { computed } from 'vue'

import { ticketStatus, type Ticket } from '@/composables/useTickets'
import { useAssets } from '@/composables/useAssets'
import { formatAge } from '@/helpers/formatAge'
import { formatZeitraum } from '@/helpers/formatZeitraum'
import { EssgewohnheitMapping } from '@codeanker/api'
import { dayjs } from '@codeanker/helpers'
import Perforation from './Perforation.vue'

const props = defineProps<{ ticket: Ticket }>()

const { logo } = useAssets()

const gueltig = computed(() => props.ticket.status === 'BESTAETIGT')
const eroeffnung = computed(() =>
  props.ticket.veranstaltung.programmPunkte.find(({ name }) => name.toLowerCase().includes('eröffnung'))
)

/** Reihenfolge wie auf dem breiten Ticket, mobil fallen Verpflegung und Eröffnung weg */
const angaben = computed(() => {
  const { person, ausschreibung, veranstaltung } = props.ticket
  return [
    { name: 'Name', wert: `${person.firstname} ${person.lastname}` },
    { name: 'Alter', wert: formatAge(person.birthday, veranstaltung.beginn) },
    { name: 'Gliederung', wert: ausschreibung.gliederung },
    {
      name: 'Verpflegung',
      wert: person.essgewohnheit ? EssgewohnheitMapping[person.essgewohnheit].human : 'Noch offen',
      nurBreit: true,
    },
    { name: 'Ort', wert: veranstaltung.ort?.name ?? 'Steht noch nicht fest', ganzeZeile: true },
    { name: 'Datum', wert: formatZeitraum(veranstaltung.beginn, veranstaltung.ende) },
    ...(eroeffnung.value
      ? [
          {
            name: 'Eröffnung',
            wert: dayjs(eroeffnung.value.startingAt).format('dddd, HH:mm [Uhr]'),
            nurBreit: true,
          },
        ]
      : []),
  ]
})
</script>

<template>
  <article
    class="flex flex-col overflow-hidden rounded-[20px] print:break-inside-avoid lg:flex-row"
    :class="gueltig ? 'bg-primary-100 dark:bg-primary-950' : 'bg-slate-100 dark:bg-slate-800'"
    :aria-label="`Ticket für ${ticket.person.firstname} ${ticket.person.lastname}`"
  >
    <div class="p-3 pb-4 lg:flex-[1_1_38%] lg:p-3.5">
      <div class="relative h-[150px] overflow-hidden rounded-xl bg-public bg-cover bg-center lg:h-full lg:min-h-[250px]">
        <div class="absolute inset-0 bg-gradient-to-t from-primary-950/90 to-primary-950/5 to-70%" />
        <div class="absolute inset-x-4 bottom-3.5 text-white lg:inset-x-5 lg:bottom-[18px]">
          <h2 class="mb-0 text-[21px] font-[650] leading-[26px] tracking-tight lg:text-[26px] lg:leading-8">
            {{ ticket.veranstaltung.name }}
          </h2>
          <p class="mb-0 text-base lg:text-[15px]">DLRG-Jugend Schleswig-Holstein</p>
        </div>
      </div>
    </div>
    <Perforation />
    <dl
      class="mb-0 grid grid-cols-2 content-center gap-x-4 gap-y-3 px-6 py-[18px] lg:flex-[1_1_36%] lg:gap-x-5 lg:gap-y-[18px] lg:p-7"
    >
      <template
        v-for="{ name, wert, ganzeZeile, nurBreit } in angaben"
        :key="name"
      >
        <div
          v-if="ganzeZeile"
          class="order-1 col-span-full hidden h-px lg:order-none lg:block"
          :class="gueltig ? 'bg-primary-300 dark:bg-primary-800' : 'bg-slate-300 dark:bg-slate-600'"
        />
        <!-- Mobil steht der Ort hinter dem Datum -->
        <div :class="{ 'order-2 col-span-full lg:order-none': ganzeZeile, 'hidden lg:block': nurBreit }">
          <dt
            class="text-[12.5px] font-semibold leading-[17px]"
            :class="gueltig ? 'text-primary-900 dark:text-primary-300' : 'text-slate-600 dark:text-gray-400'"
          >
            {{ name }}
          </dt>
          <dd class="mb-0 break-words text-[15px] leading-[21px]">{{ wert }}</dd>
        </div>
      </template>
    </dl>
    <Perforation />
    <div class="flex items-center gap-[18px] px-6 pb-5 pt-[18px] lg:w-[230px] lg:shrink-0 lg:flex-col lg:justify-center lg:gap-3.5 lg:p-5">
      <img
        :src="logo"
        alt="Dilly, das Maskottchen"
        class="size-[84px] lg:size-32"
        :class="{ grayscale: !gueltig }"
      />
      <div class="flex flex-col items-start gap-[7px] lg:items-center">
        <p
          class="mb-0 flex items-center gap-[7px] text-xl font-[650] leading-6"
          :class="gueltig ? 'text-primary-900 dark:text-primary-300' : 'text-slate-700 dark:text-gray-300'"
        >
          <component
            :is="ticketStatus[ticket.status].icon"
            class="size-6 stroke-2"
            aria-hidden="true"
          />
          {{ ticketStatus[ticket.status].text }}
        </p>
        <p
          v-if="gueltig && ticket.ausschreibung.anreise"
          class="mb-0 whitespace-pre-line text-[15px] leading-[21px] text-primary-900 dark:text-primary-300 lg:hidden"
        >
          {{ ticket.ausschreibung.anreise }}
        </p>
      </div>
    </div>
  </article>
</template>
