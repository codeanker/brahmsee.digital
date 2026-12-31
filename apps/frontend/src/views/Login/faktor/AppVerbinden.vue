<script setup lang="ts">
import { ArrowRightIcon, ArrowTopRightOnSquareIcon, ClipboardDocumentIcon } from '@heroicons/vue/24/outline'
import { useMutation, useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import Ziffernfeld from '@/components/BasicInputs/Ziffernfeld.vue'
import Button from '@/components/UIComponents/Button.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import { useBildschirm } from '@/composables/useBildschirm'
import type { RouterOutput } from '@codeanker/api'
import FehlerText from './FehlerText.vue'
import QrCode from './QrCode.vue'

/** Verbindet eine App für Einmalcodes. Gespeichert wird sie erst mit dem ersten richtigen Code. */
const { ausweis } = defineProps<{ ausweis: string }>()
const emit = defineEmits<{ fertig: [RouterOutput['authentication']['faktorAppEinrichten']] }>()

const { istSmartphone } = useBildschirm()

// Jeder Aufruf erzeugt ein neues Geheimnis. Es darf nicht wechseln, während jemand den Code abtippt.
const { data: app, error: ladefehler } = useQuery({
  queryKey: ['zweiter-faktor', 'app', ausweis],
  queryFn: () => apiClient.authentication.faktorAppVorbereiten.mutate({ ausweis }),
  staleTime: Infinity,
  gcTime: 0,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  retry: false,
})
const schluessel = computed(() => app.value?.geheimnis.match(/.{4}/g)?.join(' '))

const code = ref('')
const {
  mutate: pruefen,
  isPending,
  error,
} = useMutation({
  mutationFn: () => apiClient.authentication.faktorAppEinrichten.mutate({ ausweis: app.value!.ausweis, code: code.value }),
  onSuccess: (antwort) => emit('fertig', antwort),
  onError: () => (code.value = ''),
})

async function kopieren() {
  try {
    await navigator.clipboard.writeText(app.value!.geheimnis)
    toast.success('Schlüssel kopiert')
  } catch {
    toast.error('Der Schlüssel ließ sich nicht kopieren. Markiere ihn und kopiere ihn von Hand.')
  }
}
</script>

<template>
  <FehlerText :fehler="ladefehler" />
  <form
    v-if="app"
    class="flex flex-col gap-[21px]"
    @submit.prevent="code.length === 6 && !isPending && pruefen()"
  >
    <div class="flex flex-col gap-[13px]">
      <b class="font-semibold">{{ istSmartphone ? '1. App verbinden' : '1. Mit der App scannen' }}</b>
      <a
        v-if="istSmartphone"
        :href="app.adresse"
        class="flex h-[55px] items-center justify-center gap-2 rounded-lg bg-primary-200 font-medium text-primary-800 hover:bg-primary-300"
      >
        <ArrowTopRightOnSquareIcon class="size-5" />
        In der App öffnen
      </a>
      <div class="flex items-center gap-[21px]">
        <QrCode
          v-if="!istSmartphone"
          :inhalt="app.adresse"
          label="QR-Code zum Einrichten der App"
        />
        <div class="flex min-w-0 grow flex-col gap-2 text-[14px] leading-5 text-slate-600 dark:text-gray-400">
          {{
            istSmartphone
              ? 'Klappt das nicht, trag diesen Schlüssel in der App ein.'
              : 'Geht das Scannen nicht? Trag diesen Schlüssel in der App ein.'
          }}
          <div class="flex items-center gap-2 rounded-lg bg-gray-100 py-1.5 pl-3.5 pr-1.5 dark:bg-dark-secondary">
            <code class="grow font-mono text-[15px] tracking-wide text-primary-950 dark:text-gray-200">{{ schluessel }}</code>
            <button
              type="button"
              aria-label="Schlüssel kopieren"
              class="flex size-11 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white text-primary-950 hover:bg-gray-50 dark:border-gray-700 dark:bg-transparent dark:text-gray-200 dark:hover:bg-gray-800 md:size-9"
              @click="kopieren"
            >
              <ClipboardDocumentIcon class="size-[18px]" />
            </button>
          </div>
        </div>
      </div>
    </div>
    <div class="flex flex-col gap-2">
      <b class="font-semibold">2. Code aus der App eingeben</b>
      <Ziffernfeld
        v-model="code"
        :fokus="!istSmartphone"
        :disabled="isPending"
      />
    </div>
    <FehlerText :fehler="error" />
    <Button
      type="submit"
      gross
      full
      class="mt-[13px] flex items-center"
      :disabled="code.length < 6 || isPending"
    >
      <span>Prüfen und weiter</span>
      <ArrowRightIcon class="size-[18px]" />
    </Button>
  </form>
  <Loading v-else-if="!ladefehler" />
</template>
