<script setup lang="ts">
import { computed } from 'vue'
import type { Unvertraeglichkeit } from '@codeanker/api'
import type { RouteLocationRaw } from 'vue-router'

import EssSymbol from './EssSymbol.vue'
import MengenTabelle from '@/components/UIComponents/MengenTabelle.vue'
import OhneZahl from './OhneZahl.vue'
import { artNamen, ohneSpalten, tage, type Mahlzeit, type Mengen } from './rechnen'

/** Alle Mahlzeiten der Veranstaltung, nach Tagen getrennt */
const { mahlzeiten } = defineProps<{
  mahlzeiten: Mahlzeit[]
  mengen: (mahlzeit: Mahlzeit) => Mengen
  /** Seite einer Mahlzeit, ohne Angabe steht dort nur der Name */
  ziel?: (mahlzeit: Mahlzeit) => RouteLocationRaw
  /** Wo und wann gegessen wird, für eine einzelne Gliederung */
  wo?: (mahlzeit: Mahlzeit) => string
  /** Spalten mit Unverträglichkeiten zeigen */
  mitOhne?: boolean
  /** Liste der Personen, die bei der Mahlzeit etwas nicht vertragen */
  ohneZiel?: (mahlzeit: Mahlzeit, art: Unvertraeglichkeit) => RouteLocationRaw | undefined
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
        <template v-if="mitOhne">
          <th
            v-for="{ feld, name } in ohneSpalten"
            :key="feld"
            scope="col"
          >
            {{ name }}
          </th>
        </template>
      </tr>
    </thead>
    <tbody
      v-for="tag in alleTage"
      :key="tag.wert"
    >
      <tr class="gruppe">
        <th
          scope="rowgroup"
          :colspan="5 + (wo ? 1 : 0) + (mitOhne ? ohneSpalten.length : 0)"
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
          <template v-if="mitOhne">
            <td
              v-for="{ feld, name, art } in ohneSpalten"
              :key="feld"
            >
              <OhneZahl
                :anzahl="zahlen[feld]"
                :name="name"
                :ziel="ohneZiel?.(mahlzeit, art)"
              />
            </td>
          </template>
        </tr>
      </template>
    </tbody>
  </MengenTabelle>
</template>
