<script setup lang="ts">
import { summe } from '@codeanker/api'
import { formatCurrency, formatDate } from '@codeanker/helpers'
import { TrashIcon } from '@heroicons/vue/24/outline'
import { computed } from 'vue'

import { apiClient } from '@/api'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import Sheet from '@/components/UIComponents/Sheet.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import type { Buchung, Tshirts } from './useTshirts'

const { tshirts } = defineProps<{ tshirts: Tshirts; bearbeitbar: boolean }>()
const emit = defineEmits<{ close: [] }>()

const buchungen = computed(() =>
  tshirts.buchungen.filter(({ art }) => art === 'VERKAUF' || art === 'ZAEHLUNG').reverse()
)
const inhalt = ({ mengen, art }: Buchung) =>
  tshirts.groessen
    .filter(({ id }) => mengen[id])
    .map(({ id, name }) => `${art === 'ZAEHLUNG' && mengen[id]! > 0 ? '+' : ''}${mengen[id]} × ${name}`)
    .join(', ')
const titel = ({ art, datum }: Buchung) => `${art === 'VERKAUF' ? 'Verkauf' : 'Zählung'} am ${formatDate(datum)}`

const { mutate: loeschen, isPending } = useSpeichern(
  (id: string) => apiClient.tshirt.buchungRemove.mutate({ veranstaltungId: tshirts.angebot.veranstaltungId, id }),
  { laedt: [['tshirt']], erfolg: 'Buchung gelöscht', fehler: 'Die Buchung konnte nicht gelöscht werden.' }
)
</script>

<template>
  <Sheet
    :open="true"
    title="Verkäufe und Zählungen"
    description="Eine Zählung zeigt, um wie viel der Bestand vom erwarteten abwich."
    @update:open="emit('close')"
  >
    <div class="overflow-y-auto px-7 pb-7">
      <p v-if="buchungen.length === 0">Es gibt keine Buchungen mehr.</p>
      <ul class="mb-0 list-none pl-0">
        <li
          v-for="buchung in buchungen"
          :key="buchung.id"
          class="flex items-start justify-between gap-3 border-b border-gray-200 py-3 dark:border-gray-700"
        >
          <span class="min-w-0">
            <span class="font-medium">{{ titel(buchung) }}</span>
            <span class="block">{{ inhalt(buchung) }}</span>
            <span
              v-if="buchung.von"
              class="block text-sm text-slate-600 dark:text-gray-400"
              >{{ buchung.von }}</span
            >
          </span>
          <span class="flex shrink-0 items-center gap-2">
            <b class="font-semibold">{{
              buchung.betrag === null ? `${summe(buchung.mengen)} Stück` : formatCurrency(buchung.betrag, false, true)
            }}</b>
            <ConfirmDialog
              v-if="bearbeitbar"
              title="Buchung löschen?"
              :description="`${titel(buchung)}: ${inhalt(buchung)}. Der Bestand wird neu berechnet.`"
              action="Löschen"
              @confirm="loeschen(buchung.id)"
            >
              <button
                type="button"
                class="p-1 text-gray-600 hover:text-red-700 dark:text-gray-400 dark:hover:text-red-400"
                :aria-label="`${titel(buchung)} löschen`"
                :disabled="isPending"
              >
                <TrashIcon class="size-5" />
              </button>
            </ConfirmDialog>
          </span>
        </li>
      </ul>
    </div>
  </Sheet>
</template>
