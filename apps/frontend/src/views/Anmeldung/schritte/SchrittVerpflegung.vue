<script setup lang="ts">
import AllergienFeld from '@/components/forms/person/AllergienFeld.vue'
import EssgewohnheitKarten from '@/components/forms/person/EssgewohnheitKarten.vue'
import ChipKnopf from '@/components/UIComponents/ChipKnopf.vue'
import { getEnumOptions, NahrungsmittelIntoleranzMapping } from '@codeanker/api'
import type { Entwurf } from './entwurf'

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
      Verträgt {{ entwurf.stammdaten.firstname }} etwas nicht?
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
</template>
