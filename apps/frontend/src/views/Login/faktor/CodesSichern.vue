<script setup lang="ts">
import { ArrowDownTrayIcon, CheckIcon, ClipboardDocumentIcon, PrinterIcon } from '@heroicons/vue/24/outline'
import { ref } from 'vue'
import { toast } from 'vue-sonner'

import Button from '@/components/UIComponents/Button.vue'
import DruckSeite from '@/components/UIComponents/DruckSeite.vue'
import Hinweis from '@/components/UIComponents/Hinweis.vue'
import { useDrucken } from '@/composables/useDrucken'
import { speichereDatei } from '@/helpers/kalender'

/** Zeigt die Wiederherstellungscodes. Weiter geht es erst, wenn sie gesichert sind. */
const { codes } = defineProps<{ codes: string[] }>()
const emit = defineEmits<{ fertig: [] }>()

const gesichert = ref(false)
const { druckt, drucken } = useDrucken()

const text = () =>
  ['Wiederherstellungscodes für brahmsee.digital', 'Jeder Code gilt einmal.', '', ...codes, ''].join('\n')

async function kopieren() {
  try {
    await navigator.clipboard.writeText(text())
    toast.success('Codes kopiert')
  } catch {
    toast.error('Die Codes ließen sich nicht kopieren. Lade sie herunter oder schreib sie ab.')
  }
}
const aktionen = [
  {
    name: 'Herunterladen',
    symbol: ArrowDownTrayIcon,
    los: () => speichereDatei('brahmsee-digital-codes.txt', text(), 'text/plain;charset=utf-8'),
  },
  { name: 'Drucken', symbol: PrinterIcon, los: () => drucken('seite') },
  { name: 'Kopieren', symbol: ClipboardDocumentIcon, los: kopieren },
]
</script>

<template>
  <form
    class="flex flex-col gap-[21px]"
    @submit.prevent="gesichert && emit('fertig')"
  >
    <ul
      aria-label="Wiederherstellungscodes"
      class="mb-0 grid list-none grid-cols-2 gap-x-4 gap-y-2 rounded-xl bg-gray-100 p-4 text-center font-mono text-[17px] font-medium leading-6 dark:bg-dark-secondary"
    >
      <li
        v-for="code in codes"
        :key="code"
      >
        {{ code }}
      </li>
    </ul>
    <div class="flex flex-wrap gap-2">
      <Button
        v-for="{ name, symbol, los } in aktionen"
        :key="name"
        color="outline"
        class="flex h-[55px] flex-[1_1_120px] items-center justify-center sm:h-11"
        @click="los"
      >
        <component
          :is="symbol"
          class="size-[18px]"
        />
        <span>{{ name }}</span>
      </Button>
    </div>
    <Hinweis art="info">Du siehst die Codes nur jetzt. Neue kannst du später in deinem Account erzeugen.</Hinweis>
    <label class="flex min-h-7 items-start gap-2 leading-[22px]">
      <input
        v-model="gesichert"
        type="checkbox"
        class="mt-0.5 size-[18px]"
      />
      Ich habe die Codes an einem sicheren Ort abgelegt.
    </label>
    <Button
      type="submit"
      gross
      full
      class="mt-[13px] flex items-center"
      :disabled="!gesichert"
    >
      <CheckIcon class="size-[18px]" />
      <span>Fertig</span>
    </Button>
  </form>
  <DruckSeite
    v-if="druckt"
    titel="Wiederherstellungscodes"
    untertitel="Zweiter Faktor für brahmsee.digital"
  >
    <p>Jeder Code gilt einmal. Bewahre das Blatt so auf, dass es niemand anderes findet.</p>
    <ul class="grid list-none grid-cols-2 gap-3 pl-0 font-mono text-[14pt]">
      <li
        v-for="code in codes"
        :key="code"
      >
        {{ code }}
      </li>
    </ul>
  </DruckSeite>
</template>
