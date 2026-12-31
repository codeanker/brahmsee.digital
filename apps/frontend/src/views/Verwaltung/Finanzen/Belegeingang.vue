<script setup lang="ts">
import { formatCent, formatDate } from '@codeanker/helpers'
import { CheckIcon, MagnifyingGlassIcon } from '@heroicons/vue/24/outline'
import { computed, ref, useTemplateRef } from 'vue'

import { apiClient } from '@/api'
import Auswahl from '@/components/BasicInputs/Auswahl.vue'
import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import { ladeBelegHoch } from '@/helpers/handleUpload'
import BelegAblage from '@/components/Belege/BelegAblage.vue'
import BelegBild from '@/components/Belege/BelegBild.vue'
import { useFinanzen, useFinanzrechte } from './useFinanzen'

const { veranstaltungId, bearbeitbar } = useFinanzrechte()
const { data: eingang } = useFinanzen('eingang', { nebenbei: true })
const { data: buchungen } = useFinanzen('buchungen', { nebenbei: true })

const suche = ref('')
const von = ref('alle')
const passend = ref('alle')

const belege = computed(() =>
  (eingang.value ?? []).map((beleg) => ({
    ...beleg,
    treffer: beleg.betrag === null ? undefined : buchungen.value?.find(({ belegFehlt, betrag }) => belegFehlt && betrag === beleg.betrag),
  }))
)
const personen = computed(() => {
  const namen = new Map((eingang.value ?? []).flatMap((beleg) => (beleg.von ? [[beleg.von.id, beleg.von.name] as const] : [])))
  return Array.from(namen, ([wert, text]) => ({ wert, text })).sort((a, b) => a.text.localeCompare(b.text, 'de'))
})
const gefiltert = computed(() =>
  belege.value.filter((beleg) => {
    const text = `${beleg.notiz ?? ''} ${beleg.von?.name ?? ''}`.toLowerCase()
    return (
      text.includes(suche.value.trim().toLowerCase()) &&
      (von.value === 'alle' || beleg.von?.id === von.value) &&
      (passend.value === 'alle' || (passend.value === 'ja') === !!beleg.treffer)
    )
  })
)

const laedt = [['finanzen']]
const { mutate: hochladen, isPending } = useSpeichern(
  async (dateien: File[]) => {
    // Nacheinander, damit ein Fehler die Belege davor nicht verliert
    for (const datei of dateien) await apiClient.finanzen.belegCreate.mutate({ dateiId: await ladeBelegHoch(datei) })
  },
  {
    laedt,
    erfolg: (_, dateien) => (dateien.length === 1 ? 'Beleg hochgeladen' : `${dateien.length} Belege hochgeladen`),
    fehler: 'Der Beleg konnte nicht hochgeladen werden.',
  }
)
const { mutate: loeschen } = useSpeichern(
  (id: string) => apiClient.finanzen.belegRemove.mutate({ veranstaltungId: veranstaltungId.value!, id }),
  { laedt, erfolg: 'Beleg gelöscht', fehler: 'Der Beleg konnte nicht gelöscht werden.' }
)
const ablage = useTemplateRef('ablage')
defineExpose({ hochladen: () => ablage.value?.oeffnen() })
</script>

<template>
  <div>
    <BelegAblage
      v-if="bearbeitbar"
      ref="ablage"
      :titel="isPending ? 'Wird hochgeladen' : 'Fotos oder PDF hierher ziehen'"
      text="Auch mehrere auf einmal. Weitere Angaben sind jetzt noch nicht nötig."
      knopf="Dateien auswählen"
      mehrere
      :disabled="isPending"
      class="mb-5"
      @dateien="hochladen"
    />
    <Loading v-if="!eingang" />
    <p v-else-if="eingang.length === 0">Der Eingang ist leer, alle Belege sind zugeordnet.</p>
    <template v-else>
      <div class="mb-5 flex flex-wrap gap-2">
        <label class="relative w-full sm:w-[276px]">
          <span class="sr-only">Notiz oder Name suchen</span>
          <MagnifyingGlassIcon
            class="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-gray-600 dark:text-gray-400"
            aria-hidden="true"
          />
          <input
            v-model="suche"
            type="search"
            placeholder="Notiz oder Name suchen"
            class="!h-9 w-full !rounded-lg !border-gray-300 !bg-white !py-0 !pl-10 !pr-3 !text-base dark:!border-gray-600 dark:!bg-transparent"
          />
        </label>
        <div class="w-full sm:w-52">
          <Auswahl
            class="!h-9"
            :wert="von"
            label="Hochgeladen von"
            :optionen="[{ wert: 'alle', text: 'Hochgeladen von allen' }, ...personen]"
            @waehlen="(neu) => (von = neu)"
          />
        </div>
        <div class="w-full sm:w-52">
          <Auswahl
            class="!h-9"
            :wert="passend"
            label="Passende Buchung"
            :optionen="[
              { wert: 'alle', text: 'Alle Belege' },
              { wert: 'ja', text: 'Mit passender Buchung' },
              { wert: 'nein', text: 'Ohne passende Buchung' },
            ]"
            @waehlen="(neu) => (passend = neu)"
          />
        </div>
      </div>
      <p v-if="gefiltert.length === 0">Dazu gibt es keinen Beleg.</p>
      <ul class="mb-0 grid list-none grid-cols-1 gap-[18px] pl-0 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        <li
          v-for="beleg in gefiltert"
          :key="beleg.id"
          class="flex min-w-0 flex-col overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700"
        >
          <div class="relative border-b border-gray-200 dark:border-gray-700">
            <BelegBild
              :datei="beleg.datei"
              klein
              class="h-[180px] !overflow-hidden"
            />
            <Badge
              class="absolute left-2.5 top-2.5 !bg-white dark:!bg-gray-900"
              color="muted"
              :text="beleg.datei.pdf ? 'PDF' : 'Foto'"
            />
          </div>
          <div class="flex grow flex-col gap-1.5 px-4 pb-4 pt-3.5">
            <div class="flex justify-between gap-3 font-semibold">
              <span
                class="min-w-0 break-words"
                :class="{ 'text-gray-600 dark:text-gray-400': !beleg.notiz }"
                >{{ beleg.notiz ?? 'Ohne Notiz' }}</span
              >
              <span class="whitespace-nowrap">{{ beleg.betrag === null ? '–' : formatCent(beleg.betrag) }}</span>
            </div>
            <span class="text-gray-600 dark:text-gray-400">{{
              [beleg.von?.name, formatDate(beleg.createdAt)].filter(Boolean).join(', ')
            }}</span>
            <span
              v-if="beleg.treffer"
              class="flex gap-1.5 font-medium text-primary-700 dark:text-primary-400"
            >
              <CheckIcon class="mt-0.5 size-4 shrink-0" />
              Betrag passt zu: {{ beleg.treffer.betreff }}
            </span>
            <span
              v-else
              class="text-gray-600 dark:text-gray-400"
              >{{ beleg.betrag === null ? 'Betrag fehlt noch' : 'Keine passende Buchung gefunden' }}</span
            >
            <div
              v-if="bearbeitbar"
              class="mt-auto flex gap-2 pt-2"
            >
              <Button
                :color="beleg.treffer ? 'primary' : 'secondary'"
                :to="{ name: 'Finanzen Beleg zuordnen', params: { veranstaltungId, belegId: beleg.id } }"
                >Zuordnen</Button
              >
              <ConfirmDialog
                title="Beleg löschen?"
                description="Die Datei wird endgültig gelöscht. Wer sie hochgeladen hat, sieht sie danach auch nicht mehr."
                action="Löschen"
                @confirm="loeschen(beleg.id)"
              >
                <Button color="outline">Löschen</Button>
              </ConfirmDialog>
            </div>
          </div>
        </li>
      </ul>
    </template>
  </div>
</template>
