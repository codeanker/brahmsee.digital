<script setup lang="ts">
import { computed } from 'vue'

import DruckSeite from '@/components/UIComponents/DruckSeite.vue'
import { aufzaehlung } from '@/helpers/aufzaehlung'
import EssSymbol from './EssSymbol.vue'
import {
  artNamen,
  beiMahlzeit,
  jeOrtUndSchicht,
  ohneSpalten as alleOhne,
  schichtText,
  tage,
  type Mahlzeit,
  type Mengen,
  type Tag,
  type Verpflegung,
} from './rechnen'

/** Küchenplan auf Papier, je Tag eine Seite. Ohne Tag kommen alle. */
const { verpflegung, tag } = defineProps<{ verpflegung: Verpflegung; tag?: Tag }>()

const seiten = computed(() => (tag ? [tag] : tage(verpflegung.mahlzeiten)))
const untertitel = computed(() => {
  const { name, ort } = verpflegung.veranstaltung
  return ort ? `${name}, ${ort.name}` : name
})
// Was als Text angegeben ist, steht unter den Tabellen
const ohneSpalten = alleOhne.filter(({ feld }) => feld !== 'weitere')
const spalten: { feld: keyof Mengen; fett?: boolean }[] = [
  { feld: 'personen', fett: true },
  { feld: 'omnivor' },
  { feld: 'vegetarisch' },
  { feld: 'vegan' },
  ...ohneSpalten,
]

const zeilen = (mahlzeit: Mahlzeit) =>
  jeOrtUndSchicht(verpflegung, mahlzeit).flatMap(({ ort, zeilen }) =>
    zeilen.map(({ schicht, gruppen, mengen }) => ({
      mengen,
      text:
        ort && schicht
          ? `${ort.name}, ${schichtText(schicht)}`
          : `Ohne ${ort ? 'Schicht' : 'Essensort'}: ${gruppen.map(({ name }) => name).join(', ')}`,
    }))
  )
/** Weitere Unverträglichkeiten eines Tages. Sie stehen einmal unter den Tabellen. */
function beachten({ mahlzeiten }: Tag) {
  const meiste = new Map<string, number>()
  for (const { id } of mahlzeiten) {
    for (const { name, personen } of verpflegung.weitere.jeMahlzeit[id] ?? []) {
      meiste.set(name, Math.max(meiste.get(name) ?? 0, personen))
    }
  }
  return [...meiste].map(([name, personen]) => (personen === 1 ? `1 Person: ${name}` : `${personen} Personen: ${name}`))
}
</script>

<template>
  <DruckSeite
    v-for="seite in seiten"
    :key="seite.wert"
    :titel="`Küchenplan ${seite.lang}`"
    :untertitel="untertitel"
  >
    <section
      v-for="mahlzeit in seite.mahlzeiten"
      :key="mahlzeit.id"
      class="mb-6 break-inside-avoid"
    >
      <h2 class="mb-1 flex justify-between text-[13pt] font-semibold">
        {{ artNamen[mahlzeit.type] }}
        <span class="text-[10pt] font-normal"
          ><b class="font-semibold">{{ beiMahlzeit(verpflegung, mahlzeit.id).personen }}</b> Personen</span
        >
      </h2>
      <table class="w-full text-[9pt] tabular-nums [&_td]:px-1 [&_td]:py-1 [&_td]:text-right [&_th]:px-1 [&_th]:py-1 [&_th]:align-bottom">
        <thead>
          <tr class="border-b border-black text-right text-[8pt] leading-tight">
            <th class="text-left">Ort und Uhrzeit</th>
            <th>Personen</th>
            <th>
              <EssSymbol
                art="OMNIVOR"
                groesse="size-4"
              /><br />Omnivor
            </th>
            <th>
              <EssSymbol
                art="VEGETARISCH"
                groesse="size-4"
              /><br />Vegetarisch
            </th>
            <th>
              <EssSymbol
                art="VEGAN"
                groesse="size-4"
              /><br />Vegan
            </th>
            <th
              v-for="{ feld, name } in ohneSpalten"
              :key="feld"
              class="w-14"
            >
              {{ name }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="{ text, mengen } in zeilen(mahlzeit)"
            :key="text"
            class="border-b border-slate-300"
          >
            <th class="text-left font-semibold">{{ text }}</th>
            <td
              v-for="{ feld, fett } in spalten"
              :key="feld"
              :class="{ 'font-semibold': fett }"
            >
              {{ mengen[feld] || '' }}
            </td>
          </tr>
          <tr class="bg-slate-100 font-semibold [print-color-adjust:exact]">
            <th class="text-left">Zusammen</th>
            <td
              v-for="{ feld } in spalten"
              :key="feld"
            >
              {{ beiMahlzeit(verpflegung, mahlzeit.id)[feld] || '' }}
            </td>
          </tr>
        </tbody>
      </table>
    </section>
    <p v-if="beachten(seite).length > 0"><b class="font-semibold">Außerdem beachten:</b> {{ aufzaehlung(beachten(seite)) }}.</p>
  </DruckSeite>
</template>
