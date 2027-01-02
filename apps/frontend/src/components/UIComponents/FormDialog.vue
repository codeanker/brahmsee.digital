<script setup lang="ts">
import { ArrowRightIcon, CheckIcon } from '@heroicons/vue/24/outline'
import type { FunctionalComponent } from 'vue'

import Dialog from './Dialog.vue'
import Button from './Button.vue'

/** Formular in einem Fenster, der Normalfall. Offen, solange es eingebunden ist. */
withDefaults(
  defineProps<{
    title: string
    description?: string
    /** 820 statt 500 px, sobald eine Tabelle, Mengen oder zwei Spalten im Fenster stehen */
    breit?: boolean
    saving?: boolean
    disabled?: boolean
    action?: string
    /** Der Knopf führt zu einer weiteren Seite, der Pfeil steht dann hinter dem Text */
    weiter?: boolean
    /** Steht vor dem Text des Knopfs, sonst ein Haken */
    icon?: FunctionalComponent
  }>(),
  { action: 'Speichern', icon: CheckIcon }
)

const emit = defineEmits<{ submit: []; close: [] }>()
</script>

<template>
  <Dialog
    formular
    :title="title"
    :description="description"
    :schmal="!breit"
    @submit="emit('submit')"
    @close="emit('close')"
  >
    <slot />
    <template #aktionen>
      <slot name="aktionen" />
      <Button
        color="outline"
        @click="emit('close')"
        >Abbrechen</Button
      >
      <Button
        type="submit"
        class="flex items-center justify-center"
        :disabled="saving || disabled"
      >
        <component
          :is="icon"
          v-if="!weiter"
          class="size-5"
        />
        <span>{{ action }}</span>
        <ArrowRightIcon
          v-if="weiter"
          class="size-5"
        />
      </Button>
    </template>
  </Dialog>
</template>
