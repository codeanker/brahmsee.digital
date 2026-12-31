<script setup lang="ts">
import { PinInputInput, PinInputRoot } from 'reka-ui'
import { computed, onMounted, useTemplateRef } from 'vue'

/** Code mit sechs Ziffern. Einfügen und das automatische Ausfüllen des Smartphones verteilen sich auf die Felder. */
const { fokus } = defineProps<{ disabled?: boolean; /** Beginnt im ersten Feld */ fokus?: boolean }>()
const code = defineModel<string>({ required: true })

const ziffern = computed({
  get: () => code.value.split(''),
  set: (werte) => (code.value = werte.join('')),
})

const feld = useTemplateRef<HTMLElement>('feld')
onMounted(() => fokus && feld.value?.querySelector('input')?.focus())
</script>

<template>
  <div
    ref="feld"
    role="group"
    aria-label="Code mit sechs Ziffern"
  >
    <PinInputRoot
      v-model="ziffern"
      type="text"
      otp
      class="grid grid-cols-6 gap-2"
      :disabled="disabled"
    >
      <PinInputInput
        v-for="(_, index) in 6"
        :key="index"
        :index="index"
        :aria-label="`Ziffer ${index + 1}`"
        inputmode="numeric"
        data-ziffer
        class="h-[55px] w-full min-w-0 rounded-[10px] border border-slate-400 bg-white p-0 text-center text-[21px] font-semibold text-primary-950 focus:border-2 focus:border-primary-700 focus:bg-white dark:border-gray-600 dark:bg-dark-secondary dark:text-gray-100 dark:focus:border-primary-500 dark:focus:bg-dark-primary sm:border-gray-100 sm:bg-gray-100 dark:sm:bg-dark-secondary"
      />
    </PinInputRoot>
  </div>
</template>
