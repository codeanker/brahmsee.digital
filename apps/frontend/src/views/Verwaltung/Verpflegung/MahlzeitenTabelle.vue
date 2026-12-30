<script setup lang="ts">
import { computed } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

import EssSymbol from './EssSymbol.vue'
import MengenTabelle from '@/components/UIComponents/MengenTabelle.vue'
import { artNamen, tage, type Mahlzeit, type Mengen } from './rechnen'

/** Alle Mahlzeiten der Veranstaltung, nach Tagen getrennt */
const { mahlzeiten } = defineProps<{
  mahlzeiten: Mahlzeit[]
  mengen: (mahlzeit: Mahlzeit) => Mengen
  /** Seite einer Mahlzeit, ohne Angabe steht dort nur der Name */
  ziel?: (mahlzeit: Mahlzeit) => RouteLocationRaw
  /** Wo und wann gegessen wird, für eine einzelne Gliederung */
  wo?: (mahlzeit: Mahlzeit) => string
}>()

const alleTage = computed(() => tage(mahlzeiten))
const arten = [
  { art: 'OMNIVOR', name: 'Omnivor' },
  { art: 'VEGETARISCH', name: 'Vegetarisch' },
  { art: 'VEGAN', name: 'Vegan' },
] as const
</script>

<template>
  <MengenTabelle label="Mengen je Mahlzeit">
    <thead>
      <tr>
        <th scope="col">Mahlzeit</th>
        <th
          v-if="wo"
          scope="col"
          class="max-md:hidden"
        >
          Essensort und Zeit
        </th>
        <th scope="col">Gesamt</th>
        <th
          v-for="{ art, name } in arten"
          :key="art"
          scope="col"
        >
          <span class="flex items-center gap-1.5"
            ><EssSymbol
              :art="art"
              :name="name"
            /><span
              class="max-sm:hidden"
              aria-hidden="true"
              >{{ name }}</span
            ></span
          >
        </th>
      </tr>
    </thead>
    <tbody
      v-for="tag in alleTage"
      :key="tag.wert"
    >
      <tr class="gruppe">
        <th
          scope="rowgroup"
          :colspan="wo ? 6 : 5"
        >
          {{ tag.lang }}
        </th>
      </tr>
      <template
        v-for="(mahlzeit, i) in tag.mahlzeiten"
        :key="mahlzeit.id"
      >
        <tr
          v-for="zahlen in [mengen(mahlzeit)]"
          :key="zahlen.personen"
          :class="{ hinterlegt: i % 2 === 1 }"
        >
          <th scope="row">
            <RouterLink
              v-if="ziel"
              :to="ziel(mahlzeit)"
              class="font-medium text-primary-700 underline dark:text-primary-400"
              >{{ artNamen[mahlzeit.type] }}</RouterLink
            >
            <template v-else>{{ artNamen[mahlzeit.type] }}</template>
            <span
              v-if="wo"
              class="block text-sm text-slate-600 md:hidden dark:text-gray-400"
              >{{ wo(mahlzeit) }}</span
            >
          </th>
          <td
            v-if="wo"
            class="max-md:hidden"
          >
            {{ wo(mahlzeit) }}
          </td>
          <td class="font-semibold">{{ zahlen.personen }}</td>
          <td>{{ zahlen.omnivor }}</td>
          <td>{{ zahlen.vegetarisch }}</td>
          <td>{{ zahlen.vegan }}</td>
        </tr>
      </template>
    </tbody>
  </MengenTabelle>
</template>
