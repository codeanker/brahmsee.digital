<script setup lang="ts">
import GroesseFeld from '@/components/tshirt/GroesseFeld.vue'
import type { OeffentlicheAusschreibung } from '@/composables/useOeffentlicheAusschreibung'
import type { CustomField } from '@codeanker/api'
import type { Entwurf } from './entwurf'
import Fragen from './Fragen.vue'

/** Fragen an die Crew: Einsatz, Ausbildung und T-Shirt */
defineProps<{ fragen: CustomField[]; tshirt: OeffentlicheAusschreibung['tshirt'] }>()
const entwurf = defineModel<Entwurf>({ required: true })
</script>

<template>
  <Fragen
    v-model="entwurf"
    :fragen="fragen"
    zweispaltig
  >
    <template #danach>
      <GroesseFeld
        v-if="tshirt?.offen"
        v-model="entwurf.tshirt"
        :angebot="tshirt"
      />
    </template>
  </Fragen>
  <p
    v-if="fragen.length === 0 && !tshirt?.offen"
    class="mb-0"
  >
    Hier gibt es gerade keine Fragen.
  </p>
</template>
