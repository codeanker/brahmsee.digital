<script setup lang="ts">
import { computed } from 'vue'

import DruckSeite from '@/components/UIComponents/DruckSeite.vue'
import { formatZeitraum } from '@/helpers/formatZeitraum'
import { artNamen, einteilung, geplanteArten, schichtText, type Tag, type Verpflegung } from './rechnen'

/** Essenszeiten zum Aushängen, je Essensort eine Seite. Ohne Zahlen zu Essgewohnheiten, das hier lesen alle. */
const { verpflegung, tag } = defineProps<{ verpflegung: Verpflegung; tag?: Tag }>()

const { veranstaltung } = verpflegung
const untertitel = computed(() =>
  [veranstaltung.name, tag?.lang ?? formatZeitraum(veranstaltung.beginn, veranstaltung.ende)].join(', ')
)
const seiten = computed(() =>
  verpflegung.orte.map((ort) => ({
    ort,
    mahlzeiten: geplanteArten(verpflegung, tag).map((art) => ({
      art,
      schichten: verpflegung.schichten
        .filter(({ type }) => type === art)
        .map((schicht) => ({
          schicht,
          namen: verpflegung.gruppen
            .filter((gruppe) => {
              const { personen, schichtId } = einteilung(gruppe, tag, art)
              return gruppe.essensortId === ort.id && personen > 0 && schichtId === schicht.id
            })
            .map(({ name }) => name),
        })),
    })),
  }))
)
</script>

<template>
  <DruckSeite
    v-for="{ ort, mahlzeiten } in seiten"
    :key="ort.id"
    :titel="`Essenszeiten ${ort.name}`"
    :untertitel="untertitel"
  >
    <section
      v-for="{ art, schichten } in mahlzeiten"
      :key="art"
      class="mb-7 break-inside-avoid text-[12pt]"
    >
      <h2 class="mb-2 text-[16pt] font-semibold">{{ artNamen[art] }}</h2>
      <table class="w-full [&_*]:align-top [&_td]:py-2 [&_th]:py-2">
        <tbody>
          <tr
            v-for="{ schicht, namen } in schichten"
            :key="schicht.id"
            class="border-t border-slate-300"
          >
            <th class="w-[34%] text-left font-semibold">{{ schichtText(schicht) }} Uhr</th>
            <td>{{ namen.join(', ') || 'frei' }}</td>
          </tr>
        </tbody>
      </table>
    </section>
  </DruckSeite>
</template>
