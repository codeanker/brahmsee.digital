<script setup lang="ts">
import {
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogOverlay,
  AlertDialogPortal,
  AlertDialogRoot,
  AlertDialogTitle,
  AlertDialogTrigger,
} from 'reka-ui'

import Button from './Button.vue'

withDefaults(
  defineProps<{
    title: string
    description: string
    /** Beschriftung des Knopfs, der die Aktion ausführt */
    action: string
    color?: 'danger' | 'primary'
  }>(),
  { color: 'danger' }
)

const emit = defineEmits<{ confirm: [] }>()

const open = defineModel<boolean>('open', { default: false })
</script>

<template>
  <AlertDialogRoot v-model:open="open">
    <AlertDialogTrigger
      v-if="$slots.default"
      as-child
    >
      <slot />
    </AlertDialogTrigger>
    <AlertDialogPortal>
      <AlertDialogOverlay class="fixed inset-0 z-modal-backdrop bg-primary-950/40" />
      <AlertDialogContent
        class="fixed left-1/2 top-1/2 z-modal w-[calc(100vw-32px)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl bg-white p-6 text-primary-950 shadow-xl focus:outline-none dark:bg-dark-primary dark:text-gray-200"
      >
        <AlertDialogTitle class="mb-2 text-lg font-semibold">{{ title }}</AlertDialogTitle>
        <AlertDialogDescription class="mb-0">{{ description }}</AlertDialogDescription>
        <div class="mt-6 flex flex-wrap justify-end gap-2">
          <AlertDialogCancel as-child>
            <Button color="outline">Abbrechen</Button>
          </AlertDialogCancel>
          <AlertDialogAction as-child>
            <Button
              :color="color"
              @click="emit('confirm')"
              >{{ action }}</Button
            >
          </AlertDialogAction>
        </div>
      </AlertDialogContent>
    </AlertDialogPortal>
  </AlertDialogRoot>
</template>
