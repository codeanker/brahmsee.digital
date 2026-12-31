<script setup lang="ts">
import { formatBytes, formatCent, formatDate } from '@codeanker/helpers'
import { DocumentTextIcon, PlusIcon, TrashIcon } from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'
import { computed, onUnmounted } from 'vue'

import { apiClient } from '@/api'
import BasicDatepicker from '@/components/BasicInputs/BasicDatepicker.vue'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import GeldFeld from '@/components/BasicInputs/GeldFeld.vue'
import BelegAblage from '@/components/Belege/BelegAblage.vue'
import BelegBild from '@/components/Belege/BelegBild.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import { mittags } from '@/helpers/rollenzeitraum'
import { legeBelegAb } from '../belegHochladen'
import { satzFuer, type Belegfahrt, type Formular } from './formular'

/** Fahrten mit Bahn und Bus, zu jeder gehört ein Beleg */
const { formular } = defineProps<{ formular: Formular }>()
const fahrten = defineModel<Belegfahrt[]>({ required: true })

const { vorlage } = formular
const bahnhof = (halt: { ort: string }) => halt.ort
function ergaenze(angaben: Partial<Belegfahrt>) {
  fahrten.value.push({
    schluessel: crypto.randomUUID(),
    beleg: null,
    betrag: null,
    tag: fahrten.value.length === 0 ? mittags(vorlage.hinfahrtAm) : undefined,
    zweck: null,
    von: bahnhof(vorlage.start),
    nach: bahnhof(vorlage.ziel),
    ...angaben,
  })
}

const adressen: string[] = []
onUnmounted(() => adressen.forEach((adresse) => URL.revokeObjectURL(adresse)))
const { mutate: hochladen, isPending } = useSpeichern((datei: File) => legeBelegAb(datei, { veranstaltungId: formular.veranstaltung.id }), {
  laedt: [['finanzen', 'eigene']],
  fehler: 'Der Beleg konnte nicht hochgeladen werden.',
  danach: ({ id }, datei) => {
    const url = URL.createObjectURL(datei)
    adressen.push(url)
    const pdf = datei.type === 'application/pdf'
    ergaenze({ beleg: { id, datei: { url, pdf, name: datei.name, groesse: datei.size } } })
  },
})

// Wer unterwegs schon fotografiert hat, nimmt den Beleg von dort
const { data: eigene } = useQuery({ queryKey: ['finanzen', 'eigene'], queryFn: () => apiClient.finanzen.eigeneBelege.query() })
const gesammelt = computed(() => {
  const verwendet = new Set(fahrten.value.map(({ beleg }) => beleg?.id))
  return (eigene.value?.belege ?? []).filter(
    ({ id, stand, veranstaltungId }) =>
      stand === 'GESAMMELT' && !verwendet.has(id) && (veranstaltungId === null || veranstaltungId === formular.veranstaltung.id)
  )
})
const ohneBeleg = computed(() => satzFuer(formular.saetze, undefined)?.belegPflicht === false)
</script>

<template>
  <section
    class="karte-breit"
    aria-label="Deine Belege"
  >
    <div class="mb-4 max-md:hidden">
      <h2 class="mb-0 text-lg font-semibold">{{ fahrten.length > 1 ? 'Deine Belege' : 'Dein Bahnbeleg' }}</h2>
      <p class="mb-0 text-slate-600 dark:text-gray-400">Erstattet wird der Preis auf dem Beleg.</p>
    </div>
    <div class="flex flex-col gap-5">
      <div
        v-for="(fahrt, i) in fahrten"
        :key="fahrt.schluessel"
        class="grid grid-cols-1 gap-5 border-b border-gray-200 pb-5 dark:border-gray-700 md:grid-cols-2"
        role="group"
        :aria-label="`${i + 1}. Beleg`"
      >
        <BelegBild
          v-if="fahrt.beleg"
          class="h-[236px] rounded-xl md:h-auto md:max-h-[340px] md:min-h-[236px]"
          :datei="fahrt.beleg.datei"
        />
        <p
          v-else
          class="mb-0 flex items-center justify-center rounded-xl bg-slate-100 p-4 text-slate-600 dark:bg-slate-800 dark:text-gray-400"
        >
          Ohne Beleg
        </p>
        <div class="flex min-w-0 flex-col gap-3.5">
          <div class="flex items-center gap-3">
            <DocumentTextIcon
              class="size-6 shrink-0 text-primary-700 dark:text-primary-400"
              aria-hidden="true"
            />
            <span class="min-w-0 grow">
              <span class="block truncate font-medium">{{ fahrt.beleg?.datei.name ?? `${i + 1}. Fahrt` }}</span>
              <span
                v-if="fahrt.beleg"
                class="block text-sm text-slate-600 dark:text-gray-400"
                >{{ ['Hochgeladen', fahrt.beleg.datei.groesse && formatBytes(fahrt.beleg.datei.groesse, 0)].filter(Boolean).join(', ') }}</span
              >
            </span>
            <button
              type="button"
              class="rounded-lg border border-gray-200 p-2 hover:text-red-700 dark:border-gray-700"
              :aria-label="`${i + 1}. Beleg aus der Abrechnung nehmen`"
              @click="fahrten.splice(i, 1)"
            >
              <TrashIcon class="size-5" />
            </button>
          </div>
          <div class="grid grid-cols-2 gap-3.5 lg:grid-cols-1 2xl:grid-cols-2">
            <GeldFeld
              v-model="fahrt.betrag"
              label="Betrag laut Beleg"
              required
            />
            <BasicDatepicker
              v-model="fahrt.tag"
              label="Reisetag"
              text-input
              required
              :enable-time-picker="false"
            />
          </div>
          <div class="grid grid-cols-2 gap-3.5">
            <BasicInput
              v-model="fahrt.von"
              label="Von"
              placeholder="Bahnhof"
              :maxlength="100"
              required
            />
            <BasicInput
              v-model="fahrt.nach"
              label="Nach"
              placeholder="Bahnhof"
              :maxlength="100"
              required
            />
          </div>
        </div>
      </div>
      <BelegAblage
        :titel="fahrten.length === 0 ? 'Beleg hinzufügen' : 'Weiteren Beleg hinzufügen'"
        :text="fahrten.length === 0 ? 'Foto oder PDF vom Ticket' : 'Zum Beispiel die Rückfahrt oder den Bus vor Ort'"
        :knopf="isPending ? 'Lädt hoch …' : 'Datei auswählen'"
        :disabled="isPending"
        @dateien="([datei]) => datei && hochladen(datei)"
      />
      <div v-if="gesammelt.length > 0">
        <h3 class="mb-1.5 text-base font-medium">Aus deinen gesammelten Belegen</h3>
        <button
          v-for="{ id, betreff, datum, betrag, datei } in gesammelt"
          :key="id"
          type="button"
          class="flex w-full items-center gap-2 border-t border-gray-200 py-2.5 text-left hover:text-primary-700 dark:border-gray-700"
          @click="ergaenze({ beleg: { id, datei }, betrag })"
        >
          <PlusIcon
            class="size-5 shrink-0 text-primary-700 dark:text-primary-400"
            aria-hidden="true"
          />
          <span class="min-w-0 grow truncate">{{ betreff || `Beleg vom ${formatDate(datum)}` }}</span>
          <span v-if="betrag">{{ formatCent(betrag) }}</span>
        </button>
      </div>
      <button
        v-if="ohneBeleg"
        type="button"
        class="self-start font-medium text-primary-700 underline dark:text-primary-400"
        @click="ergaenze({})"
      >
        Fahrt ohne Beleg eintragen
      </button>
    </div>
  </section>
</template>
