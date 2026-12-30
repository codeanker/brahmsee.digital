<script setup lang="ts">
import { useNow } from '@vueuse/core'
import { computed, ref } from 'vue'

import Badge from '@/components/UIComponents/Badge.vue'
import { dayjs, groupBy } from '@codeanker/helpers'

type Punkt = {
  id: string
  name: string
  description?: string | null
  location: string
  startingAt: Date
  endingAt: Date
}

const props = defineProps<{ punkte: Punkt[] }>()

const now = useNow({ interval: 30_000 })
const laeuft = ({ startingAt, endingAt }: Punkt) => startingAt <= now.value && now.value < endingAt

const tage = computed(() =>
  Object.entries(groupBy(props.punkte, ({ startingAt }) => dayjs(startingAt).format('YYYY-MM-DD'))).map(
    ([id, punkte]) => ({ id, datum: dayjs(id), punkte })
  )
)
const gewaehlt = ref<string>()
/** Auf dem Smartphone steht immer ein Tag da: heute oder der erste */
const mobilerTag = computed(
  () =>
    tage.value.find(({ id }) => id === gewaehlt.value) ??
    tage.value.find(({ datum }) => datum.isSame(now.value, 'day')) ??
    tage.value[0]
)
const uhrzeit = (datum: Date) => dayjs(datum).format('HH:mm')
</script>

<template>
  <p
    v-if="punkte.length === 0"
    class="text-slate-600 dark:text-gray-400"
  >
    Das Programm steht noch nicht fest.
  </p>
  <template v-else>
    <!-- Smartphone: ein Tag nach dem anderen -->
    <div class="flex flex-col gap-[18px] print:hidden md:hidden">
      <div class="grid auto-cols-[minmax(72px,1fr)] grid-flow-col gap-2 overflow-x-auto">
        <button
          v-for="{ id, datum } in tage"
          :key="id"
          type="button"
          :aria-pressed="id === mobilerTag.id"
          :aria-label="datum.format('dddd, D. MMMM')"
          class="flex h-[62px] flex-col items-center justify-center rounded-xl border text-lg font-semibold leading-5"
          :class="
            id === mobilerTag.id ? 'border-primary-700 bg-primary-700 text-white' : 'border-gray-200 dark:border-gray-700'
          "
          @click="gewaehlt = id"
        >
          <span class="text-[13.5px] font-medium">{{ datum.format('dd') }}</span>
          {{ datum.format('D.') }}
        </button>
      </div>
      <ul>
        <li
          v-for="punkt in mobilerTag.punkte"
          :key="punkt.id"
          class="flex min-h-[74px] items-center gap-4"
          :class="
            laeuft(punkt)
              ? 'rounded-xl bg-primary-100 px-3.5 text-primary-900 dark:bg-primary-950 dark:text-primary-300'
              : 'border-b border-gray-200 text-slate-600 dark:border-gray-700 dark:text-gray-400'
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
          class="h-10 rounded-full border px-4 text-[15px]"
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
          <tr class="border-b-2 border-slate-300 text-left dark:border-gray-700 [&>th]:px-2.5 [&>th]:py-3.5 [&>th]:font-bold">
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
              laeuft(punkt) ? 'bg-primary-100 dark:bg-primary-950' : index % 2 === 1 ? 'bg-slate-50 dark:bg-slate-800' : ''
            "
          >
            <td class="tabular-nums">{{ uhrzeit(punkt.startingAt) }} bis {{ uhrzeit(punkt.endingAt) }}</td>
            <td>
              <b class="font-semibold">{{ punkt.name }}</b>
              <span
                v-if="punkt.description"
                class="block text-slate-600 dark:text-gray-400"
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
