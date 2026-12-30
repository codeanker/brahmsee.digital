<script setup lang="ts">
import { ArrowUpTrayIcon } from '@heroicons/vue/24/outline'
import { useTemplateRef } from 'vue'

import Button from '@/components/UIComponents/Button.vue'
import { useDokumente } from '@/composables/useDokumente'

defineProps<{ text: string }>()
defineOptions({ inheritAttrs: false })
const {
  hochladen: { mutate: hochladen, isPending },
} = useDokumente()

const feld = useTemplateRef('feld')

function onChange(event: Event) {
  const input = event.target as HTMLInputElement
  const datei = input.files?.[0]
  if (datei) hochladen(datei)
  input.value = ''
}
</script>

<template>
  <div>
    <Button
      v-bind="$attrs"
      class="flex items-center"
      :disabled="isPending"
      @click="feld?.click()"
    >
      <ArrowUpTrayIcon class="size-5" />
      <span>{{ isPending ? 'Wird hochgeladen' : text }}</span>
    </Button>
    <input
      ref="feld"
      type="file"
      class="hidden"
      aria-label="Dokument auswählen"
      accept=".pdf,.xlsx,.xls,.png,.jpg,.jpeg,.zip,.doc,.docx"
      @change="onChange"
    />
  </div>
</template>
