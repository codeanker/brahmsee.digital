<script setup lang="ts">
import { istIban } from '@codeanker/api'
import { dayjs, formatCent, formatDate } from '@codeanker/helpers'
import { ArrowDownTrayIcon } from '@heroicons/vue/24/outline'
import { computed, ref, watch } from 'vue'

import { apiClient } from '@/api'
import BasicDatepicker from '@/components/BasicInputs/BasicDatepicker.vue'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import Button from '@/components/UIComponents/Button.vue'
import FormSheet from '@/components/UIComponents/FormSheet.vue'
import Hinweis from '@/components/UIComponents/Hinweis.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import { mehrzahl } from '@/helpers/mehrzahl'
import { alsTag } from '@/helpers/rollenzeitraum'
import { useFinanzen, useFinanzrechte } from './useFinanzen'

/** Erzeugt eine SEPA-Datei für freigegebene Reisekosten und Auslagen */
const emit = defineEmits<{ close: [] }>()

const { veranstaltungId, veranstaltung } = useFinanzrechte()
const { data: auszahlung } = useFinanzen('auszahlung', { nebenbei: true })

const gewaehlt = ref<string[]>([])
const heute = dayjs().startOf('day').toDate()
const ausfuehrenAm = ref<Date | undefined>(dayjs().hour(12).toDate())
const zweck = ref(`Reisekosten und Auslagen ${veranstaltung.value?.name ?? ''}`.trim().slice(0, 140))
const aendertKonto = ref(false)
const konto = ref({ inhaber: '', iban: '' })

let vorbelegt = false
watch(
  auszahlung,
  (neu) => {
    if (!neu) return
    const moegliche = neu.offen.filter((eintrag) => eintrag.konto !== null).map(({ id }) => id)
    gewaehlt.value = vorbelegt ? gewaehlt.value.filter((id) => moegliche.includes(id)) : moegliche
    vorbelegt = true
  },
  { immediate: true }
)
const auswahl = computed(() => (auszahlung.value?.offen ?? []).filter(({ id }) => gewaehlt.value.includes(id)))
const summe = computed(() => auswahl.value.reduce((n, { betrag }) => n + betrag, 0))
/** Mehrere Beträge an dasselbe Konto gehen zusammen raus */
const ueberweisungen = computed(() => new Set(auswahl.value.map(({ gegenueber, konto }) => `${gegenueber}/${konto}`)).size)

const { mutate: speichereKonto, isPending: speichertKonto } = useSpeichern(
  () => apiClient.finanzen.kontoPatch.mutate({ veranstaltungId: veranstaltungId.value!, ...konto.value }),
  {
    laedt: [['finanzen', 'auszahlung']],
    erfolg: 'Konto gespeichert',
    fehler: 'Das Konto konnte nicht gespeichert werden.',
    danach: () => (aendertKonto.value = false),
  }
)

function ladeHerunter({ name, xml }: { name: string; xml: string }) {
  const adresse = URL.createObjectURL(new Blob([xml], { type: 'application/xml' }))
  const link = Object.assign(document.createElement('a'), { href: adresse, download: name })
  link.click()
  URL.revokeObjectURL(adresse)
}
const { mutate: ladeSepa, isPending: laedtSepa } = useSpeichern((id: string) => apiClient.finanzen.sepa.mutate({ id }), {
  laedt: [],
  fehler: 'Die SEPA-Datei konnte nicht geladen werden.',
  danach: ladeHerunter,
})
const { mutate: auszahlen, isPending } = useSpeichern(
  () =>
    apiClient.finanzen.auszahlen.mutate({
      veranstaltungId: veranstaltungId.value!,
      buchungIds: gewaehlt.value,
      ausfuehrenAm: alsTag(ausfuehrenAm.value)!,
      verwendungszweck: zweck.value,
    }),
  {
    laedt: [['finanzen']],
    erfolg: 'Auszahlung angelegt',
    fehler: 'Die Auszahlung konnte nicht angelegt werden.',
    // Schlägt nur der Download fehl, steht die Datei noch unter den früheren Auszahlungen
    danach: ({ id }) => ladeSepa(id, { onSuccess: () => emit('close') }),
  }
)
</script>

<template>
  <FormSheet
    title="Auszahlen"
    description="Freigegebene Reisekosten und Auslagen"
    action="SEPA-Datei herunterladen"
    :icon="ArrowDownTrayIcon"
    :saving="isPending || laedtSepa"
    :disabled="gewaehlt.length === 0 || !auszahlung?.konto || aendertKonto"
    @submit="auszahlen()"
    @close="emit('close')"
  >
    <Loading v-if="!auszahlung" />
    <template v-else>
      <p
        v-if="auszahlung.offen.length === 0"
        class="mb-0"
      >
        Es gibt gerade nichts auszuzahlen. Hier steht, was du freigibst.
      </p>
      <div v-else>
        <label
          v-for="{ id, gegenueber, betreff, betrag, konto: iban } in auszahlung.offen"
          :key="id"
          class="flex items-center gap-3 border-t border-gray-200 py-2.5 dark:border-gray-700"
          :class="iban ? 'cursor-pointer' : 'opacity-70'"
        >
          <input
            v-model="gewaehlt"
            type="checkbox"
            class="checkbox"
            :value="id"
            :disabled="!iban"
          />
          <span class="min-w-0 grow">
            <span class="block font-medium">{{ gegenueber }}</span>
            <span class="block text-sm text-slate-600 dark:text-gray-400">{{ betreff }}{{ iban ? '' : ', Konto fehlt noch' }}</span>
          </span>
          <span class="whitespace-nowrap font-semibold">{{ formatCent(betrag) }}</span>
        </label>
        <p class="mb-0 flex justify-between gap-3 border-t-2 border-slate-300 pt-3 font-semibold dark:border-gray-600">
          <span>{{ mehrzahl(ueberweisungen, 'Überweisung', 'Überweisungen') }}</span>
          <span>{{ formatCent(summe) }}</span>
        </p>
      </div>
      <fieldset
        v-if="!auszahlung.konto || aendertKonto"
        class="flex flex-col gap-3.5 rounded-xl border border-gray-200 p-4 dark:border-gray-700"
      >
        <legend class="sr-only">Konto der Veranstaltung</legend>
        <p class="mb-0">Von welchem Konto wird überwiesen?</p>
        <BasicInput
          v-model="konto.inhaber"
          label="Kontoinhaber*in"
          :maxlength="70"
        />
        <BasicInput
          v-model="konto.iban"
          label="IBAN"
          :maxlength="42"
        />
        <div class="flex gap-2">
          <Button
            :disabled="speichertKonto || !istIban(konto.iban) || konto.inhaber.trim() === ''"
            @click="speichereKonto()"
            >Konto speichern</Button
          >
          <Button
            v-if="auszahlung.konto"
            color="outline"
            @click="aendertKonto = false"
            >Abbrechen</Button
          >
        </div>
      </fieldset>
      <div
        v-else
        class="flex items-center gap-3 rounded-lg bg-slate-100 px-3.5 py-2.5 dark:bg-slate-800"
      >
        <span class="min-w-0 grow">
          <span class="block text-sm text-slate-600 dark:text-gray-400">Konto</span>
          {{ auszahlung.konto.inhaber }}, {{ auszahlung.konto.iban }}
        </span>
        <button
          type="button"
          class="font-medium text-primary-700 underline dark:text-primary-400"
          @click="aendertKonto = true"
        >
          Ändern
        </button>
      </div>
      <div class="flex flex-col gap-3.5">
        <BasicDatepicker
          v-model="ausfuehrenAm"
          class="w-[180px]"
          label="Ausführen am"
          text-input
          required
          :enable-time-picker="false"
          :disabled-dates="{ to: heute }"
        />
        <BasicInput
          v-model="zweck"
          label="Verwendungszweck"
          :maxlength="140"
          required
        />
      </div>
      <Hinweis art="gut">
        Du bekommst eine SEPA-Datei für das Online-Banking. Überwiesen wird erst, wenn du sie dort freigibst.
      </Hinweis>
      <div v-if="auszahlung.frueher.length > 0">
        <h3 class="mb-1.5 text-[15px] font-semibold">Frühere Auszahlungen</h3>
        <div
          v-for="{ id, ausfuehrenAm: am, betrag } in auszahlung.frueher"
          :key="id"
          class="flex items-center gap-3 border-t border-gray-200 py-2 dark:border-gray-700"
        >
          <span class="grow">{{ formatDate(am) }}</span>
          <span>{{ formatCent(betrag) }}</span>
          <button
            type="button"
            class="rounded p-1 text-primary-700 dark:text-primary-400"
            :aria-label="`SEPA-Datei vom ${formatDate(am)} noch einmal laden`"
            :disabled="laedtSepa"
            @click="ladeSepa(id)"
          >
            <ArrowDownTrayIcon class="size-5" />
          </button>
        </div>
      </div>
    </template>
  </FormSheet>
</template>
