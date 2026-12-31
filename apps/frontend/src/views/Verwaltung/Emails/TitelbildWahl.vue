<script setup lang="ts">
import { ArrowUpTrayIcon } from '@heroicons/vue/24/outline'
import { useMutation } from '@tanstack/vue-query'
import { computed, useId } from 'vue'
import { toast } from 'vue-sonner'

import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import { titelbilder } from '@codeanker/api'
import { bildarten, ladeMailbildHoch } from './mailbild'

/** Bild unter dem Kopf der E-Mail: mitgeliefert, selbst hochgeladen oder keins */
const { mitStandard = false, disabled = false } = defineProps<{
  /** Das Bild aus dem Aussehen der Veranstaltung lässt sich übernehmen */
  mitStandard?: boolean
  disabled?: boolean
}>()
const model = defineModel<string>({ required: true })
const feldId = useId()

const optionen = computed(() => {
  const feste = [
    ...(mitStandard ? [{ value: 'standard', label: 'Wie im Aussehen eingestellt' }] : []),
    ...titelbilder.map(({ wert, name }) => ({ value: wert as string, label: name as string })),
    { value: 'ohne', label: 'Kein Titelbild' },
  ]
  return feste.some(({ value }) => value === model.value) ? feste : [...feste, { value: model.value, label: 'Eigenes Bild' }]
})

const { mutate: hochladen, isPending } = useMutation({
  mutationFn: ladeMailbildHoch,
  onSuccess: (id) => (model.value = id),
  onError: (error) => toast.error(errorMessage(error, 'Das Bild konnte nicht hochgeladen werden.')),
})
function gewaehlt(event: Event) {
  const feld = event.target as HTMLInputElement
  if (feld.files?.[0]) hochladen(feld.files[0])
  feld.value = ''
}
</script>

<template>
  <div class="flex flex-wrap items-end gap-2.5">
    <BasicSelect
      v-model="model"
      label="Titelbild"
      class="min-w-52 grow"
      :options="optionen"
      :disabled="disabled"
    />
    <label
      v-if="!disabled"
      :for="feldId"
      class="flex cursor-pointer items-center gap-2 rounded-lg border border-gray-200 px-4 py-[9px] font-medium leading-5 focus-within:ring-2 focus-within:ring-primary-700 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800"
    >
      <ArrowUpTrayIcon
        class="size-5"
        aria-hidden="true"
      />
      {{ isPending ? 'Wird hochgeladen' : 'Eigenes Bild' }}
      <input
        :id="feldId"
        type="file"
        class="sr-only"
        :accept="bildarten"
        :disabled="isPending"
        @change="gewaehlt"
      />
    </label>
  </div>
</template>
