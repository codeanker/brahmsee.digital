<script setup lang="ts">
import MahlzeitenWahl from '@/components/BasicInputs/MahlzeitenWahl.vue'
import AllergienFeld from '@/components/forms/person/AllergienFeld.vue'
import EssgewohnheitKarten from '@/components/forms/person/EssgewohnheitKarten.vue'
import ChipKnopf from '@/components/UIComponents/ChipKnopf.vue'
import { getEnumOptions, NahrungsmittelIntoleranzMapping } from '@codeanker/api'
import type { OeffentlicheAusschreibung } from '@/composables/useOeffentlicheAusschreibung'
import type { Entwurf } from './entwurf'

defineProps<{
  /** Die Crew wählt ihre Mahlzeiten selbst, Gliederungen essen immer mit */
  crew?: boolean
  mahlzeiten: OeffentlicheAusschreibung['mahlzeiten']
}>()
const entwurf = defineModel<Entwurf>({ required: true })
</script>

<template>
  <EssgewohnheitKarten
    v-model="entwurf.essen.essgewohnheit"
    label="Essgewohnheit"
    required
  />
  <fieldset>
    <legend class="mb-2.5 text-[16px] font-semibold leading-6">
      {{ crew ? 'Verträgst du etwas nicht?' : `Verträgt ${entwurf.stammdaten.firstname} etwas nicht?` }}
    </legend>
    <div class="flex flex-wrap gap-2">
      <ChipKnopf
        v-for="{ value, label } in getEnumOptions(NahrungsmittelIntoleranzMapping)"
        :key="value"
        :aktiv="entwurf.essen.intoleranzen[value]"
        class="h-11 text-[15px]"
        @click="entwurf.essen.intoleranzen[value] = !entwurf.essen.intoleranzen[value]"
        >{{ label }}</ChipKnopf
      >
    </div>
  </fieldset>
  <AllergienFeld
    v-model="entwurf.essen.weitereIntoleranzen"
    label="Weitere Allergien"
  />
  <MahlzeitenWahl
    v-if="crew && entwurf.zeitraum"
    v-model="entwurf.mahlzeitenIds"
    :mahlzeiten="mahlzeiten"
    :von="entwurf.zeitraum.anreise"
    :bis="entwurf.zeitraum.abreise"
  />
</template>
