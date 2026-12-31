<script setup lang="ts">
import { ArrowLeftIcon, HomeIcon, MagnifyingGlassIcon, MapPinIcon, PencilIcon } from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'
import { refDebounced } from '@vueuse/core'
import { DialogClose, DialogContent, DialogDescription, DialogOverlay, DialogPortal, DialogRoot, DialogTitle } from 'reka-ui'
import { computed, ref } from 'vue'

import { apiClient } from '@/api'
import { ortAus, type Halt } from './formular'

/** Start, Zwischenziel oder Ziel. Ein Klick öffnet die Suche, auf dem Smartphone füllt sie den Bildschirm. */
const { art, freigabeId, bekannte } = defineProps<{
  art: 'Von' | 'Über' | 'Nach'
  freigabeId: string
  /** Adressen, die ohne Suche zur Auswahl stehen */
  bekannte: { name: string; halt: Halt }[]
}>()
const model = defineModel<Halt>({ required: true })

const fragen = { Von: 'Wo bist du gestartet?', Über: 'Wo bist du noch vorbeigefahren?', Nach: 'Wohin bist du gefahren?' }

const offen = ref(false)
const text = ref('')
const gesucht = refDebounced(
  computed(() => text.value.trim()),
  300
)
const { data: treffer, isFetching } = useQuery({
  queryKey: ['reisekosten', 'adressen', freigabeId, gesucht],
  queryFn: () => apiClient.reisekosten.adressen.query({ freigabeId, text: gesucht.value }),
  enabled: computed(() => offen.value && gesucht.value.length >= 3),
  staleTime: Infinity,
})
const sucht = computed(() => isFetching.value || gesucht.value !== text.value.trim())

function oeffnen() {
  text.value = model.value.text
  offen.value = true
}
function waehle({ text, ort, lat, lon }: Halt) {
  model.value = { text, ort, lat, lon }
  offen.value = false
}
/** „Süderstraße 12, 23769 Fehmarn“ steht in zwei Zeilen */
const zeilen = ({ text: adresse }: Halt) => {
  const [erste, ...rest] = adresse.split(', ')
  return { erste, zweite: rest.join(', ') }
}
</script>

<template>
  <button
    type="button"
    class="flex w-full items-center gap-3 rounded-lg bg-slate-100 px-3.5 py-3 text-left hover:bg-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-700 dark:bg-slate-800 dark:hover:bg-slate-700"
    @click="oeffnen"
  >
    <span
      class="size-3 shrink-0 rounded-full border-[3px] border-primary-700 dark:border-primary-500"
      :class="{ 'bg-primary-700 dark:bg-primary-500': art === 'Nach' }"
      aria-hidden="true"
    />
    <span class="w-10 shrink-0 text-slate-600 dark:text-gray-400">{{ art }}</span>
    <span
      class="min-w-0 break-words"
      :class="{ 'text-slate-600 dark:text-gray-400': !model.text }"
      >{{ model.text || 'Adresse suchen' }}</span
    >
  </button>

  <DialogRoot v-model:open="offen">
    <DialogPortal>
      <DialogOverlay class="fixed inset-0 z-modal bg-primary-950/40" />
      <DialogContent
        class="fixed z-modal flex flex-col bg-white p-5 text-primary-950 focus:outline-none dark:bg-dark-primary dark:text-gray-200 max-md:inset-0 max-md:pt-[max(20px,env(safe-area-inset-top))] md:left-1/2 md:top-[12vh] md:max-h-[76vh] md:w-[520px] md:-translate-x-1/2 md:rounded-3xl md:p-7 md:shadow-xl"
      >
        <div class="mb-4 flex items-center gap-3">
          <DialogClose
            class="-ml-2 flex size-11 shrink-0 items-center justify-center rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-700"
            aria-label="Zurück zum Formular"
          >
            <ArrowLeftIcon class="size-6" />
          </DialogClose>
          <DialogTitle class="mb-0 text-xl font-bold">{{ fragen[art] }}</DialogTitle>
        </div>
        <DialogDescription class="sr-only">Straße und Ort eintippen und einen Vorschlag wählen</DialogDescription>
        <div class="relative mb-4 shrink-0">
          <MagnifyingGlassIcon
            class="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-slate-600 dark:text-gray-400"
            aria-hidden="true"
          />
          <input
            v-model="text"
            type="text"
            class="adresssuche"
            aria-label="Adresse"
            placeholder="Straße, Ort"
            maxlength="200"
            autocomplete="off"
            @focus="($event.target as HTMLInputElement).select()"
          />
        </div>
        <div class="min-h-0 grow overflow-y-auto">
          <button
            v-for="{ name, halt } in bekannte"
            :key="name"
            type="button"
            class="mb-3 flex w-full items-center gap-3 rounded-xl border border-primary-200 bg-primary-50 px-3.5 py-3 text-left hover:bg-primary-100 dark:border-primary-800 dark:bg-primary-950"
            @click="waehle(halt)"
          >
            <HomeIcon
              class="size-5 shrink-0 text-primary-700 dark:text-primary-400"
              aria-hidden="true"
            />
            <span class="min-w-0">
              <span class="block font-medium">{{ name }}</span>
              <span class="block break-words text-sm text-slate-600 dark:text-gray-400">{{ halt.text }}</span>
            </span>
          </button>
          <ul
            v-if="text.trim().length >= 3"
            class="mb-0 border-t border-gray-200 dark:border-gray-700"
            :aria-busy="sucht"
          >
            <li
              v-for="(halt, i) in sucht ? [] : treffer"
              :key="i"
              class="border-b border-gray-200 dark:border-gray-700"
            >
              <button
                type="button"
                class="adress-zeile"
                @click="waehle(halt)"
              >
                <MapPinIcon
                  class="size-5 shrink-0 text-primary-700 dark:text-primary-400"
                  aria-hidden="true"
                />
                <span class="min-w-0">
                  <span class="block font-medium">{{ zeilen(halt).erste }}</span>
                  <span class="block text-sm text-slate-600 dark:text-gray-400">{{ zeilen(halt).zweite }}</span>
                </span>
              </button>
            </li>
            <li>
              <button
                type="button"
                class="adress-zeile"
                @click="waehle({ text: text.trim(), ort: ortAus(text), lat: null, lon: null })"
              >
                <PencilIcon
                  class="size-5 shrink-0 text-slate-600 dark:text-gray-400"
                  aria-hidden="true"
                />
                <span class="min-w-0">
                  <span class="block break-words font-medium">„{{ text.trim() }}“ übernehmen</span>
                  <span class="block text-sm text-slate-600 dark:text-gray-400">{{
                    sucht ? 'Vorschläge werden gesucht …' : 'Die Kilometer trägst du dann selbst ein.'
                  }}</span>
                </span>
              </button>
            </li>
          </ul>
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>

<style lang="scss" scoped>
.adresssuche {
  @apply pl-11;
}

.adress-zeile {
  @apply flex w-full items-center gap-3 px-1 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800;
}
</style>
