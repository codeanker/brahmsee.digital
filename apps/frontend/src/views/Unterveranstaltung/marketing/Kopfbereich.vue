<script setup lang="ts">
import { PlusIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import { computed, ref } from 'vue'
import { toast } from 'vue-sonner'

import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import Card from '@/components/UIComponents/Card.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import { handleUpload } from '@/helpers/handleUpload'
import type { Entwurf } from './entwurf'

const { urls } = defineProps<{ urls: Record<string, string> }>()
const emit = defineEmits<{ bild: [fileId: string, url: string] }>()
const entwurf = defineModel<Entwurf>({ required: true })

const maximal = 4
const laedt = ref(false)
const bilder = computed(() => entwurf.value.bilder)

async function hochladen(event: Event) {
  const feld = event.target as HTMLInputElement
  const datei = feld.files?.[0]
  if (!datei) return
  laedt.value = true
  try {
    const { id } = await handleUpload(datei)
    emit('bild', id, URL.createObjectURL(datei))
    entwurf.value.bilder.push({ fileId: id, name: '' })
  } catch {
    toast.error('Das Bild konnte nicht hochgeladen werden.')
  } finally {
    laedt.value = false
    feld.value = ''
  }
}
</script>

<template>
  <Card title="Kopfbereich">
    <div class="flex flex-col gap-4">
      <BasicInput
        v-model="entwurf.heroTitle"
        label="Titel"
        required
      />
      <BasicInput
        v-model="entwurf.heroSubtitle"
        label="Untertitel"
      />
      <fieldset>
        <legend class="mb-1.5 font-medium">Bilder</legend>
        <div class="flex flex-wrap gap-2.5">
          <div
            v-for="(bild, index) in bilder"
            :key="bild.fileId"
            class="relative"
          >
            <img
              :src="urls[bild.fileId]"
              :alt="bild.name || `Bild ${index + 1}`"
              class="size-[92px] rounded-xl object-cover"
            />
            <button
              type="button"
              class="absolute -right-1.5 -top-1.5 rounded-full border border-gray-200 bg-white p-1 text-red-700 shadow dark:border-gray-700 dark:bg-dark-secondary dark:text-red-400"
              :aria-label="`Bild ${index + 1} entfernen`"
              title="Entfernen"
              @click="entwurf.bilder.splice(index, 1)"
            >
              <XMarkIcon class="size-4" />
            </button>
          </div>
          <label
            v-if="bilder.length < maximal"
            class="flex size-[92px] cursor-pointer items-center justify-center rounded-xl border border-dashed border-gray-400 focus-within:outline focus-within:outline-2 focus-within:outline-primary-700 hover:border-primary-700"
          >
            <span class="sr-only">Bild hinzufügen</span>
            <Loading v-if="laedt" />
            <PlusIcon
              v-else
              class="size-5"
            />
            <input
              type="file"
              class="sr-only"
              accept="image/png, image/jpeg, image/webp"
              :disabled="laedt"
              @change="hochladen"
            />
          </label>
        </div>
        <p class="mb-0 mt-1.5 text-sm text-slate-600 dark:text-gray-400">
          Bis zu {{ maximal }} Bilder. Ohne eigene zeigt die Seite Bilder vom Brahmsee.
        </p>
        <div
          v-if="bilder.length > 0"
          class="mt-3 grid gap-3 sm:grid-cols-2"
        >
          <BasicInput
            v-for="(bild, index) in bilder"
            :key="bild.fileId"
            v-model="bild.name"
            :label="`Beschreibung zu Bild ${index + 1}`"
            placeholder="z.B. Steg am See"
          />
        </div>
      </fieldset>
    </div>
  </Card>
</template>
