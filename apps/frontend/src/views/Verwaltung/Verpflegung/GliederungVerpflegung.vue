<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import Loading from '@/components/UIComponents/Loading.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import { useAktiveVeranstaltung } from '@/composables/useAktiveVeranstaltung'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { mehrzahl } from '@/helpers/mehrzahl'
import Betroffene from './Betroffene.vue'
import MahlzeitenTabelle from './MahlzeitenTabelle.vue'
import MengenKarten from './MengenKarten.vue'
import { angabenVon, schichtText, type Mahlzeit } from './rechnen'
import { useVerpflegung } from './useVerpflegung'

/** Mengen und Essenszeiten einer einzelnen Gliederung. Planen lässt sich nur in der Veranstaltung. */
const { setTitle } = useRouteTitle()
setTitle('Verpflegung')

const route = useRoute()
const { darfHier } = useAktiveVeranstaltung()
const { verpflegung } = useVerpflegung()
const gruppe = computed(() => verpflegung.value?.gruppen.find(({ id }) => id === route.params.unterveranstaltungId))

function wo({ id }: Mahlzeit) {
  const { orte, schichten } = verpflegung.value!
  const ort = orte.find((ort) => ort.id === gruppe.value!.essensortId)
  const schicht = schichten.find((schicht) => schicht.id === gruppe.value!.jeMahlzeit[id]!.schichtId)
  return [ort?.name, schicht && schichtText(schicht)].filter(Boolean).join(', ') || 'steht noch nicht fest'
}
const betroffene = computed(() =>
  verpflegung
    .value!.betroffene.filter(({ gruppeId }) => gruppeId === gruppe.value!.id)
    .map(({ id, name, arten, weitere, mahlzeitIds }) => ({
      id,
      name,
      angaben: angabenVon({ arten, weitere }),
      text: mehrzahl(mahlzeitIds.length, 'Mahlzeit', 'Mahlzeiten'),
      ziel: darfHier('anmeldungen.ansehen')
        ? {
            name: 'Ausschreibung Anmeldung',
            params: { unterveranstaltungId: gruppe.value!.id, anmeldungId: id },
          }
        : undefined,
    }))
)
</script>

<template>
  <div>
    <PageHeader
      title="Verpflegung"
      :description="gruppe && `${mehrzahl(gruppe.gesamt.personen, 'bestätigte Person', 'bestätigte Personen')} von euch`"
    />
    <Loading v-if="!verpflegung" />
    <p v-else-if="!gruppe">Für diese Ausschreibung gibt es keine Angaben zur Verpflegung.</p>
    <template v-else>
      <MengenKarten :mengen="gruppe.gesamt" />
      <div class="grid items-start gap-5 xl:grid-cols-seitenspalte">
        <p v-if="verpflegung.mahlzeiten.length === 0">Für diese Veranstaltung sind noch keine Mahlzeiten eingetragen.</p>
        <MahlzeitenTabelle
          v-else
          :mahlzeiten="verpflegung.mahlzeiten"
          :mengen="({ id }) => gruppe!.jeMahlzeit[id]!"
          :wo="wo"
        />
        <Betroffene
          titel="Betroffene"
          :sichtbar="verpflegung.namenSichtbar"
          :personen="betroffene"
        />
      </div>
    </template>
  </div>
</template>
