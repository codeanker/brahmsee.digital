<script setup lang="ts">
import { PrinterIcon } from '@heroicons/vue/24/outline'
import { useNow } from '@vueuse/core'
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

import Badge from '@/components/UIComponents/Badge.vue'
import { dayjs, groupBy } from '@codeanker/helpers'

export type Punkt = {
  id: string
  name: string
  description?: string | null
  location: string
  startingAt: Date
  endingAt: Date
}

const props = defineProps<{
  punkte: Punkt[]
  /** Auf den öffentlichen Seiten: ein Tag auf einmal, die Auswahl steht neben den Punkten. Der Slot ist die Überschrift,
   * ohne ihn fehlt auch der Satz darunter. */
  darstellung?: 'gezeichnet' | 'schlicht'
  /** Seite mit der Fassung zum Drucken, nur auf der Marketingseite */
  drucken?: RouteLocationRaw
}>()

const now = useNow({ interval: 30_000 })
const laeuft = ({ startingAt, endingAt }: Punkt) => startingAt <= now.value && now.value < endingAt

const tage = computed(() =>
  Object.entries(groupBy(props.punkte, ({ startingAt }) => dayjs(startingAt).format('YYYY-MM-DD'))).map(
    ([id, punkte]) => ({ id, datum: dayjs(id), punkte })
  )
)
const gewaehlt = ref<string>()
/** Auf dem Smartphone und der Marketingseite steht immer ein Tag da: heute oder der erste */
const einTag = computed(
  () =>
    tage.value.find(({ id }) => id === gewaehlt.value) ??
    tage.value.find(({ datum }) => datum.isSame(now.value, 'day')) ??
    tage.value[0]
)
// Bei vielen Tagen liegt der heutige am Smartphone sonst außerhalb der Reihe
const reihe = useTemplateRef<HTMLElement>('reihe')
onMounted(() => {
  const knopf = reihe.value?.querySelector<HTMLElement>('[aria-pressed=true]')
  if (reihe.value && knopf) reihe.value.scrollLeft = knopf.offsetLeft - (reihe.value.clientWidth - knopf.offsetWidth) / 2
})
const uhrzeit = (datum: Date) => dayjs(datum).format('HH:mm')
</script>

<template>
  <p
    v-if="punkte.length === 0"
    class="text-gray-600 dark:text-gray-400"
  >
    Das Programm steht noch nicht fest.
  </p>
  <!-- Marketingseite: richtet sich nach der Breite der Seite, damit auch die Vorschau stimmt -->
  <div
    v-else-if="darstellung"
    class="grid grid-rows-[auto_1fr] items-start gap-x-[72px] text-gray-900 seite-tablet:gap-x-10 seite-mobil:grid-cols-1 seite-mobil:grid-rows-none"
    :class="darstellung === 'gezeichnet' ? 'grid-cols-[minmax(0,5fr)_minmax(0,8fr)]' : 'grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]'"
  >
    <div class="min-w-0">
      <slot />
      <p
        v-if="$slots.default"
        class="mb-0 mt-3 text-pretty text-[18px] leading-[28px] text-gray-600 seite-mobil:mt-1.5 seite-mobil:text-[16px] seite-mobil:leading-[25px]"
      >
        Kleine Änderungen sind möglich, hier steht immer der aktuelle Stand.
      </p>
      <div
        v-if="tage.length > 1"
        ref="reihe"
        role="group"
        aria-label="Tag"
        class="relative mt-[26px] flex max-w-[340px] flex-col gap-2 seite-mobil:-mx-1.5 seite-mobil:mt-3.5 seite-mobil:first:-mt-1.5 seite-mobil:grid seite-mobil:max-w-none seite-mobil:auto-cols-[minmax(68px,1fr)] seite-mobil:grid-flow-col seite-mobil:overflow-x-auto seite-mobil:p-1.5"
      >
        <button
          v-for="{ id, datum } in tage"
          :key="id"
          type="button"
          :aria-pressed="id === einTag.id"
          :aria-label="datum.format('dddd, D. MMMM')"
          class="flex h-14 items-center justify-between gap-4 border px-5 text-[17px] seite-mobil:h-[62px] seite-mobil:flex-col seite-mobil:justify-center seite-mobil:gap-0 seite-mobil:rounded-[14px] seite-mobil:px-1 seite-mobil:text-[18px] seite-mobil:font-[650] seite-mobil:leading-[22px]"
          :class="[
            darstellung === 'gezeichnet' ? 'rounded-[28px]' : 'rounded-xl',
            id === einTag.id
              ? 'border-fw-knopf bg-fw-knopf text-white'
              : 'border-gray-200 bg-white hover:border-gray-400 seite-mobil:border-gray-300',
          ]"
          @click="gewaehlt = id"
        >
          <span class="font-[650] seite-mobil:hidden">{{ datum.format('dddd') }}</span>
          <span class="seite-mobil:hidden">{{ datum.format('D. MMMM') }}</span>
          <span class="hidden text-[14px] font-medium leading-[18px] seite-mobil:block">{{ datum.format('dd') }}</span>
          <span class="hidden seite-mobil:block">{{ datum.format('D.') }}</span>
        </button>
      </div>
    </div>
    <ol
      :aria-label="einTag.datum.format('dddd, D. MMMM')"
      class="col-start-2 row-span-2 row-start-1 mb-0 min-w-0 seite-mobil:col-start-1 seite-mobil:row-auto"
      :class="darstellung === 'gezeichnet' ? 'pt-2 seite-mobil:pt-5' : 'seite-mobil:pt-2'"
    >
      <li
        v-for="punkt in einTag.punkte"
        :key="punkt.id"
        class="group relative grid"
        :class="[
          darstellung === 'gezeichnet'
            ? 'grid-cols-[92px_minmax(0,1fr)] gap-x-14 pb-7 last:pb-0 seite-mobil:grid-cols-[68px_minmax(0,1fr)] seite-mobil:gap-x-[38px] seite-mobil:pb-6'
            : 'grid-cols-[112px_minmax(0,1fr)] gap-x-6 border-t border-gray-200 py-3.5 seite-mobil:grid-cols-[68px_minmax(0,1fr)] seite-mobil:gap-x-3.5',
          { '-mx-3.5 rounded-xl bg-fw-hell px-3.5': darstellung === 'schlicht' && laeuft(punkt) },
        ]"
      >
        <template v-if="darstellung === 'gezeichnet'">
          <span
            aria-hidden="true"
            class="absolute left-[109px] top-[27px] -bottom-1 w-0.5 bg-fw-hell group-last:hidden seite-mobil:left-[79px]"
          />
          <span
            aria-hidden="true"
            class="absolute left-[104px] top-[9px] size-3 rounded-full bg-fw-knopf ring-[5px] ring-fw-hell seite-mobil:left-[74px]"
          />
        </template>
        <div
          class="tabular-nums"
          :class="{ 'text-right': darstellung === 'gezeichnet' }"
        >
          <b class="block text-[19px] font-[650] leading-[28px] seite-mobil:text-[17px] seite-mobil:leading-[26px]">{{
            uhrzeit(punkt.startingAt)
          }}</b>
          <span class="whitespace-nowrap text-[14px] leading-[20px] text-gray-600">bis {{ uhrzeit(punkt.endingAt) }}</span>
        </div>
        <div
          class="min-w-0"
          :class="{ '-mx-3.5 -my-2.5 rounded-xl bg-fw-hell px-3.5 py-2.5': darstellung === 'gezeichnet' && laeuft(punkt) }"
        >
          <div class="flex flex-wrap items-baseline justify-between gap-x-4">
            <h3
              class="mb-0 min-w-0 break-words text-[19px] font-[650] leading-[28px] seite-mobil:text-[17px] seite-mobil:leading-[26px]"
            >
              {{ punkt.name }}
            </h3>
            <span
              v-if="laeuft(punkt)"
              class="font-semibold text-fw-knopf"
              >Läuft gerade</span
            >
          </div>
          <p class="mb-0 text-[16px] leading-[24px] text-gray-600 seite-mobil:text-[15px] seite-mobil:leading-[22px]">
            {{ punkt.location }}
            <span
              v-if="punkt.description"
              class="block"
              >{{ punkt.description }}</span
            >
          </p>
        </div>
      </li>
    </ol>
    <RouterLink
      v-if="drucken"
      :to="drucken"
      class="mt-3.5 inline-flex min-h-11 items-center gap-2 justify-self-start font-semibold text-fw-knopf underline seite-mobil:mt-[18px]"
    >
      <PrinterIcon class="size-[19px]" />
      Programm drucken
    </RouterLink>
  </div>
  <template v-else>
    <!-- Smartphone: ein Tag nach dem anderen -->
    <div class="flex flex-col gap-[18px] print:hidden md:hidden">
      <div class="grid auto-cols-[minmax(72px,1fr)] grid-flow-col gap-2 overflow-x-auto">
        <button
          v-for="{ id, datum } in tage"
          :key="id"
          type="button"
          :aria-pressed="id === einTag.id"
          :aria-label="datum.format('dddd, D. MMMM')"
          class="flex h-[62px] flex-col items-center justify-center rounded-xl border text-lg font-semibold leading-5"
          :class="
            id === einTag.id ? 'border-primary-700 bg-primary-700 text-white' : 'border-gray-200 dark:border-gray-700'
          "
          @click="gewaehlt = id"
        >
          <span class="text-[13.5px] font-medium">{{ datum.format('dd') }}</span>
          {{ datum.format('D.') }}
        </button>
      </div>
      <ul>
        <li
          v-for="punkt in einTag.punkte"
          :key="punkt.id"
          class="flex min-h-[74px] items-center gap-4"
          :class="
            laeuft(punkt)
              ? 'rounded-xl bg-primary-100 px-3.5 text-primary-900 dark:bg-primary-950 dark:text-primary-300'
              : 'border-b border-gray-200 text-gray-600 dark:border-gray-700 dark:text-gray-400'
          "
        >
          <span class="w-[52px] shrink-0 text-lg font-semibold tabular-nums">{{ uhrzeit(punkt.startingAt) }}</span>
          <span class="min-w-0 grow">
            <b class="block text-lg font-[650] text-primary-950 dark:text-gray-200">{{ punkt.name }}</b>
            <span class="text-[14.5px]">{{ punkt.location }}</span>
          </span>
          <span
            v-if="laeuft(punkt)"
            class="shrink-0 font-semibold"
            >Läuft gerade</span
          >
        </li>
      </ul>
    </div>

    <!-- Ab Tablet und auf Papier: Tabelle, nach Tagen getrennt -->
    <div class="hidden print:block md:block">
      <div class="mb-5 flex flex-wrap gap-2 print:hidden">
        <button
          v-for="{ id, name } in [
            { id: undefined, name: 'Alle Tage' },
            ...tage.map(({ id, datum }) => ({ id, name: datum.format('dd, DD.MM.') })),
          ]"
          :key="name"
          type="button"
          :aria-pressed="gewaehlt === id"
          class="h-10 rounded-full border px-4 text-base"
          :class="
            gewaehlt === id
              ? 'border-primary-700 bg-primary-100 font-semibold text-primary-800 dark:bg-primary-950 dark:text-primary-300'
              : 'border-gray-200 font-medium dark:border-gray-700'
          "
          @click="gewaehlt = id"
        >
          {{ name }}
        </button>
      </div>
      <table class="w-full [&_td]:px-2.5 [&_td]:py-3.5">
        <thead>
          <tr class="border-b-2 border-gray-300 text-left dark:border-gray-700 [&>th]:px-2.5 [&>th]:py-3.5 [&>th]:font-bold">
            <th
              scope="col"
              class="w-1/5"
            >
              Uhrzeit
            </th>
            <th
              scope="col"
              class="w-2/5"
            >
              Programmpunkt
            </th>
            <th
              scope="col"
              class="w-[24%]"
            >
              Ort
            </th>
            <td><span class="sr-only">Stand</span></td>
          </tr>
        </thead>
        <tbody
          v-for="{ id, datum, punkte: liste } in tage.filter((tag) => gewaehlt === undefined || tag.id === gewaehlt)"
          :key="id"
          class="print:break-inside-avoid"
        >
          <tr>
            <th
              scope="rowgroup"
              colspan="4"
              class="px-2.5 pb-2 pt-4 text-left text-lg font-[650]"
            >
              {{ datum.format('dddd, D. MMMM') }}
            </th>
          </tr>
          <tr
            v-for="(punkt, index) in liste"
            :key="punkt.id"
            :class="
              laeuft(punkt) ? 'bg-primary-100 dark:bg-primary-950' : index % 2 === 1 ? 'bg-gray-50 dark:bg-gray-800' : ''
            "
          >
            <td class="tabular-nums">{{ uhrzeit(punkt.startingAt) }} bis {{ uhrzeit(punkt.endingAt) }}</td>
            <td>
              <b class="font-semibold">{{ punkt.name }}</b>
              <span
                v-if="punkt.description"
                class="block text-gray-600 dark:text-gray-400"
                >{{ punkt.description }}</span
              >
            </td>
            <td>{{ punkt.location }}</td>
            <td>
              <Badge
                v-if="laeuft(punkt)"
                color="secondary"
                text="Läuft gerade"
                class="-my-1"
              />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </template>
</template>
