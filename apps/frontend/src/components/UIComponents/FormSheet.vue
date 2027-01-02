<script setup lang="ts">
import { ValidateForm } from '@codeanker/validation'
import { ArrowRightIcon, CheckIcon } from '@heroicons/vue/24/outline'
import type { FunctionalComponent } from 'vue'

import Button from './Button.vue'
import Sheet from './Sheet.vue'

/**
 * Drawer mit Formular, nur wenn mehrere Einträge einer Liste oder eines Plans nacheinander bearbeitet werden.
 * Sonst `FormDialog`. Offen, solange er eingebunden ist.
 */
withDefaults(
  defineProps<{
    title: string
    description?: string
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
  <Sheet
    :open="true"
    :title="title"
    :description="description"
    @update:open="emit('close')"
  >
    <ValidateForm
      class="flex min-h-0 grow flex-col"
      @submit="emit('submit')"
    >
      <div class="flex min-h-0 grow flex-col gap-5 overflow-y-auto px-5 py-2 sm:px-7 [&>*]:shrink-0">
        <slot />
      </div>
      <div class="fenster-knoepfe mx-5 flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-gray-200 py-5 dark:border-gray-700 sm:mx-7">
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
      </div>
    </ValidateForm>
  </Sheet>
</template>
