<script setup lang="ts">
import { rechneAusgabe, summe } from '@codeanker/api'
import { computed } from 'vue'

import DruckSeite from '@/components/UIComponents/DruckSeite.vue'
import { useAktiveVeranstaltung } from '@/composables/useAktiveVeranstaltung'
import type { Tshirts } from './useTshirts'

/** Ein Abschnitt je Gruppe zum Abschneiden. Wer seine T-Shirts schon hat, bekommt keinen mehr. */
const { tshirts } = defineProps<{ tshirts: Tshirts }>()
const { veranstaltung } = useAktiveVeranstaltung()

const zettel = computed(() => {
  const alle = rechneAusgabe(tshirts.gruppen, tshirts.buchungen).filter(({ mengen }) => summe(mengen) > 0)
  const offen = alle.filter(({ ausgegeben }) => !ausgegeben)
  return offen.length > 0 ? offen : alle
})
</script>

<template>
  <DruckSeite
    titel="Packzettel T-Shirts"
    :untertitel="veranstaltung?.name ?? ''"
  >
    <div class="columns-2 gap-4">
      <section
        v-for="{ gruppe, mengen } in zettel"
        :key="gruppe.id"
        class="mb-4 break-inside-avoid border border-dashed border-slate-400 p-3"
      >
        <h2 class="mb-1.5 flex items-baseline justify-between gap-2 text-[13pt] font-semibold">
          {{ gruppe.name }}
          <span class="shrink-0 text-[10pt]">{{ summe(mengen) }} Stück</span>
        </h2>
        <table class="w-full tabular-nums">
          <tbody>
            <tr
              v-for="{ id, name } in tshirts.groessen.filter((groesse) => mengen[groesse.id])"
              :key="id"
              class="border-t border-slate-300"
            >
              <td class="w-6 py-1"><span class="block size-3 border border-black" /></td>
              <th
                scope="row"
                class="py-1 text-left font-medium"
              >
                {{ name }}
              </th>
              <td class="py-1 text-right font-semibold">{{ mengen[id] }}</td>
            </tr>
          </tbody>
        </table>
        <p
          v-if="gruppe.ohneGroesse > 0"
          class="mb-0 mt-1.5 text-[9pt]"
        >
          Ohne Angabe der Größe: {{ gruppe.ohneGroesse }}
        </p>
        <p class="mb-0 mt-8 border-t border-black pt-0.5 text-[8pt]">Datum, erhalten von</p>
      </section>
    </div>
  </DruckSeite>
</template>
