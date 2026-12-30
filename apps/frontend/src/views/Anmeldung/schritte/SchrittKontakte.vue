<script setup lang="ts">
import GroesseFeld from '@/components/tshirt/GroesseFeld.vue'
import type { OeffentlicheAusschreibung } from '@/composables/useOeffentlicheAusschreibung'
import type { CustomField } from '@codeanker/api'
import type { Entwurf } from './entwurf'
import Fragen from './Fragen.vue'
import Notfallkontakte from './Notfallkontakte.vue'

defineProps<{ fragen: CustomField[]; tshirt: OeffentlicheAusschreibung['tshirt'] }>()
const entwurf = defineModel<Entwurf>({ required: true })
</script>

<template>
  <Notfallkontakte v-model="entwurf" />

  <template v-if="tshirt?.offen">
    <h2 class="mb-0 mt-1.5 text-[16px] font-[650] leading-[23px]">T-Shirt</h2>
    <GroesseFeld
      v-model="entwurf.tshirt"
      :angebot="tshirt"
    />
  </template>
  <template v-if="fragen.length > 0">
    <h2 class="mb-0 mt-1.5 text-[16px] font-[650] leading-[23px]">Fragen der Gliederung</h2>
    <Fragen
      v-model="entwurf"
      :fragen="fragen"
    />
  </template>
</template>
