<script setup lang="ts">
import { uhrzeitLesen } from '@/helpers/uhrzeit'

defineProps<{ id: string; required?: boolean }>()

/** Uhrzeit als HH:mm. Ein Feld vom Typ „time“ würde je nach Browser „02:00 PM“ zeigen. */
const model = defineModel<string>({ required: true })

function uebernehmen() {
  model.value = uhrzeitLesen(model.value) ?? model.value
}
</script>

<template>
  <input
    :id="id"
    v-model="model"
    type="text"
    inputmode="numeric"
    autocomplete="off"
    placeholder="HH:MM"
    maxlength="5"
    pattern="([01][0-9]|2[0-3]):[0-5][0-9]"
    title="Uhrzeit von 00:00 bis 23:59"
    class="input-style"
    :required="required"
    @change="uebernehmen"
  />
</template>
