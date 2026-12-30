<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import Umschalter from '@/components/UIComponents/Umschalter.vue'
import MahlzeitenTabelle from './MahlzeitenTabelle.vue'
import MengenKarten from './MengenKarten.vue'
import MengenKopf from './MengenKopf.vue'
import MengenTabelle from '@/components/UIComponents/MengenTabelle.vue'
import MengenZellen from './MengenZellen.vue'
import { beiMahlzeit, gesamt, summe } from './rechnen'
import { useVerpflegung } from './useVerpflegung'

const route = useRoute()
const router = useRouter()
const { verpflegung, unvertraeglich } = useVerpflegung()

const ansichten = [
  { wert: 'mahlzeit', text: 'Nach Mahlzeit' },
  { wert: 'gliederung', text: 'Nach Gliederung' },
]
const ansicht = computed({
  get: () => (route.query.nach === 'gliederung' ? 'gliederung' : 'mahlzeit'),
  set: (nach) => router.replace({ query: nach === 'gliederung' ? { nach } : {} }),
})

/** Gliederungen nach Essensort, solange es keine Orte gibt in einer Liste */
const bloecke = computed(() => {
  const { orte, gruppen } = verpflegung.value!
  const da = gruppen.filter((gruppe) => gruppe.gesamt.personen > 0)
  return [...orte, { id: null, name: orte.length > 0 ? 'Ohne Essensort' : 'Alle Gliederungen' }]
    .map(({ id, name }) => ({ id, name, gruppen: da.filter(({ essensortId }) => essensortId === id) }))
    .filter(({ gruppen }) => gruppen.length > 0)
})
</script>

<template>
  <div v-if="verpflegung">
    <MengenKarten
      :mengen="gesamt(verpflegung)"
      :ziel="(art) => unvertraeglich({ art })"
    />
    <Umschalter
      v-model="ansicht"
      class="mb-4"
      :optionen="ansichten"
      label="Auswertung"
    />
    <template v-if="ansicht === 'mahlzeit'">
      <p v-if="verpflegung.mahlzeiten.length === 0">Für diese Veranstaltung sind noch keine Mahlzeiten eingetragen.</p>
      <MahlzeitenTabelle
        v-else
        :mahlzeiten="verpflegung.mahlzeiten"
        :mengen="({ id }) => beiMahlzeit(verpflegung!, id)"
        :ziel="({ id }) => ({ name: 'Verpflegung Mahlzeit', params: { mahlzeitId: id } })"
        mit-ohne
        :ohne-ziel="({ id }, art) => unvertraeglich({ art, mahlzeit: id })"
      />
    </template>
    <MengenTabelle
      v-else
      label="Mengen je Gliederung"
    >
      <thead>
        <tr>
          <th scope="col">Gliederung</th>
          <MengenKopf />
        </tr>
      </thead>
      <tbody
        v-for="{ id, name, gruppen } in bloecke"
        :key="id ?? ''"
      >
        <tr class="gruppe">
          <th
            scope="rowgroup"
            colspan="11"
          >
            {{ name }}
          </th>
        </tr>
        <tr
          v-for="(gruppe, i) in gruppen"
          :key="gruppe.id"
          :class="{ hinterlegt: i % 2 === 1 }"
        >
          <th
            scope="row"
            class="!font-medium"
          >
            {{ gruppe.name }}
          </th>
          <MengenZellen
            :mengen="gruppe.gesamt"
            :ziel="(art) => unvertraeglich({ art, gliederung: gruppe.id })"
          />
        </tr>
        <tr class="summe">
          <th scope="row">Summe {{ id === null ? '' : name }}</th>
          <MengenZellen
            :mengen="summe(gruppen.map(({ gesamt }) => gesamt))"
            :ziel="(art) => unvertraeglich({ art, gliederung: gruppen.map(({ id }) => id).join(',') })"
          />
        </tr>
      </tbody>
    </MengenTabelle>
  </div>
</template>
