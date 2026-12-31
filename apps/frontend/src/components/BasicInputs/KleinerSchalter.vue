<script setup lang="ts">
import { SwitchRoot, SwitchThumb } from 'reka-ui'

/** Schalter in einer Tabellenzeile, die Überschrift steht über der Spalte */
defineProps<{ label: string; disabled?: boolean }>()
const model = defineModel<boolean>({ required: true })
</script>

<template>
  <SwitchRoot
    v-model="model"
    :aria-label="label"
    :disabled="disabled"
    class="relative inline-flex h-6 w-[42px] shrink-0 items-center rounded-full bg-slate-400 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-700 focus-visible:ring-offset-2 disabled:opacity-60 data-[state=checked]:bg-primary-700 dark:bg-gray-600 dark:data-[state=checked]:bg-primary-700"
    @click.stop
  >
    <SwitchThumb class="block size-5 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-5" />
  </SwitchRoot>
</template>
