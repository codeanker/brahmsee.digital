<script setup lang="ts">
import { DocumentIcon, PhotoIcon } from '@heroicons/vue/24/outline'
import { ref, watch } from 'vue'

/** Foto oder PDF eines Belegs. Was der Browser nicht zeigen kann, lässt sich öffnen. */
const { datei, drehung = 0 } = defineProps<{
  datei: { url: string | null; pdf: boolean; name?: string | null }
  /** In Grad, im Uhrzeigersinn */
  drehung?: number
  gross?: boolean
  /** Kleine Vorschau ohne Link */
  klein?: boolean
}>()

const fehlt = ref(false)
watch(
  () => datei.url,
  () => (fehlt.value = false)
)
</script>

<template>
  <div class="flex items-center justify-center overflow-auto bg-slate-100 p-4 dark:bg-slate-800">
    <img
      v-if="datei.url && !datei.pdf && !fehlt"
      :src="datei.url"
      alt="Foto des Belegs"
      :loading="klein ? 'lazy' : 'eager'"
      class="shadow-md transition-transform"
      :class="gross ? 'max-w-none' : 'max-h-full max-w-full object-contain'"
      :style="{ transform: `rotate(${drehung}deg)` }"
      @error="fehlt = true"
    />
    <div
      v-else
      class="flex flex-col items-center gap-2 text-center text-slate-600 dark:text-gray-400"
    >
      <component
        :is="datei.pdf ? DocumentIcon : PhotoIcon"
        class="size-10"
        aria-hidden="true"
      />
      <span v-if="!datei.url">Die Datei wurde nicht vollständig hochgeladen.</span>
      <span v-else-if="!datei.pdf">Das Foto lässt sich hier nicht anzeigen.</span>
      <a
        v-if="datei.url && !klein"
        :href="datei.url"
        target="_blank"
        rel="noopener noreferrer"
        class="font-medium text-primary-700 underline dark:text-primary-400"
        >{{ datei.pdf ? 'PDF laden' : 'Foto laden' }}</a
      >
    </div>
  </div>
</template>
