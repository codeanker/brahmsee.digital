<script setup lang="ts">
import { computed } from 'vue'

import BasicInputNumber from './BasicInputNumber.vue'
import type { Feldbreite } from './defaultProps'

/** Betrag in Euro, gespeichert als ganze Cent. Ein leeres Feld ist `null`. */
defineProps<{ label: string; required?: boolean; disabled?: boolean; breite?: Feldbreite; hinweis?: string }>()
const cent = defineModel<number | null | undefined>({ required: true })

const euro = computed({
  get: () => (cent.value == null ? undefined : cent.value / 100),
  set: (wert: unknown) => (cent.value = typeof wert === 'number' ? Math.round(wert * 100) : null),
})
</script>

<template>
  <BasicInputNumber
    v-model="euro as number"
    :label="label"
    placeholder="0,00 €"
    suffix=" €"
    :min="0"
    :min-fraction-digits="2"
    :max-fraction-digits="2"
    :required="required"
    :disabled="disabled"
    :breite="breite ?? 'betrag'"
    :hinweis="hinweis"
  />
</template>
