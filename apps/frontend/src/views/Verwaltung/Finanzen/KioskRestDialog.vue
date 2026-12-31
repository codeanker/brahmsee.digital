<script setup lang="ts">
import { ref } from 'vue'

import { apiClient } from '@/api'
import FormDialog from '@/components/UIComponents/FormDialog.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import type { Kiosk } from './useFinanzen'

/** Was am Ende von jedem Artikel übrig ist */
const { veranstaltungId, artikel } = defineProps<{ veranstaltungId: string; artikel: Kiosk['artikel'] }>()
const emit = defineEmits<{ close: [] }>()

/** Leer heißt noch nicht gezählt, 0 heißt ausverkauft */
const reste = ref<Record<string, string>>(Object.fromEntries(artikel.map(({ id, rest }) => [id, rest === null ? '' : String(rest)])))

const { mutate: speichern, isPending } = useSpeichern(
  () =>
    apiClient.finanzen.kioskArtikelPatch.mutate({
      veranstaltungId,
      artikel: artikel.map((eintrag) => {
        const rest = reste.value[eintrag.id]!.trim()
        return { ...eintrag, rest: rest === '' ? null : Number(rest) }
      }),
    }),
  { laedt: [['finanzen', 'kiosk']], erfolg: 'Restbestand gespeichert', fehler: 'Der Restbestand konnte nicht gespeichert werden.', danach: () => emit('close') }
)
</script>

<template>
  <FormDialog
    title="Restbestand eintragen"
    description="Ein leeres Feld heißt: noch nicht gezählt."
    :saving="isPending"
    @submit="speichern()"
    @close="emit('close')"
  >
    <div>
      <label
        v-for="{ id, name, gekauft } in artikel"
        :key="id"
        class="flex items-center justify-between gap-3 border-t border-gray-200 py-2 first:border-0 dark:border-gray-700"
      >
        <span class="min-w-0">
          {{ name }}
          <span class="block text-sm text-slate-600 dark:text-gray-400">{{ gekauft }} gekauft</span>
        </span>
        <input
          v-model="reste[id]"
          type="number"
          min="0"
          :max="gekauft"
          step="1"
          inputmode="numeric"
          class="!h-9 !w-24 shrink-0 !rounded-md !border-slate-300 !bg-white !px-2.5 !py-0 !text-right !text-base dark:!border-gray-600 dark:!bg-transparent"
        />
      </label>
    </div>
  </FormDialog>
</template>
