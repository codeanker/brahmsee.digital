<script setup lang="ts">
import { rechneKassenbuch } from '@codeanker/api'
import { dayjs, formatCent, formatDate } from '@codeanker/helpers'
import { CalculatorIcon, PlusIcon, PrinterIcon } from '@heroicons/vue/24/outline'
import { computed, ref } from 'vue'

import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import DatenListe from '@/components/UIComponents/DatenListe.vue'
import DruckSeite from '@/components/UIComponents/DruckSeite.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import { useDrucken } from '@/composables/useDrucken'
import BuchungNeuSheet from './BuchungNeuSheet.vue'
import FinanzenRahmen from './FinanzenRahmen.vue'
import KasseSheet from './KasseSheet.vue'
import Kassenbuch from './Kassenbuch.vue'
import KasseZaehlenSheet from './KasseZaehlenSheet.vue'
import { useFinanzen, useFinanzrechte } from './useFinanzen'

const { veranstaltungId, bearbeitbar } = useFinanzrechte()
const { data: kasse } = useFinanzen('kasse')
const { druckt, drucken } = useDrucken()

const buch = computed(() => rechneKassenbuch(kasse.value?.anfang ?? 0, kasse.value?.zeilen ?? []))
const blende = ref<'buchung' | 'zaehlen' | 'einrichten'>()
const zaehltag = ref(new Date())

const tagText = (datum: Date) => dayjs(datum).format('YYYY-MM-DD')
const heute = tagText(new Date())
/** Jeder Tag der Veranstaltung mit seiner letzten Zählung, dazu Zählungen außerhalb. Künftige Tage fehlen noch. */
const tage = computed(() => {
  if (!kasse.value) return []
  const { veranstaltung, zaehlungen, anfangAm } = kasse.value
  const alle = new Set(zaehlungen.map(({ datum }) => tagText(datum)))
  let tag = dayjs(anfangAm ?? veranstaltung.aufbauBeginn ?? veranstaltung.beginn)
  // Liegt der Anfang Monate vorher, zählen nur die Tage vor Ort
  const ersterTag = dayjs(veranstaltung.aufbauBeginn ?? veranstaltung.beginn)
  if (tag.isBefore(ersterTag)) tag = ersterTag
  for (; !tag.isAfter(veranstaltung.ende, 'day') && tag.format('YYYY-MM-DD') <= heute; tag = tag.add(1, 'day')) {
    alle.add(tag.format('YYYY-MM-DD'))
  }
  return Array.from(alle)
    .sort()
    .map((datum) => {
      const zaehlung = zaehlungen.filter((eintrag) => tagText(eintrag.datum) === datum).at(-1)
      return { datum, zaehlung, differenz: zaehlung ? zaehlung.gezaehlt - zaehlung.soll : 0 }
    })
})
const letzte = computed(() => kasse.value?.zaehlungen.at(-1))
const daten = computed(() => [
  { name: 'Verantwortlich', wert: kasse.value?.verantwortlich ?? 'noch niemand' },
  { name: 'Letzte Zählung', wert: letzte.value ? dayjs(letzte.value.datum).format('dd, D. MMMM') : 'noch keine' },
])
function zaehlen(datum = heute) {
  // Mittags, damit es in jeder Zeitzone derselbe Tag bleibt
  zaehltag.value = new Date(`${datum}T12:00Z`)
  blende.value = 'zaehlen'
}
</script>

<template>
  <FinanzenRahmen beschreibung="Kassenbuch der Barkasse. Belege, die bar bezahlt wurden, stehen automatisch hier.">
    <template #aktionen>
      <Button
        color="secondary"
        class="flex items-center"
        @click="drucken('seite')"
      >
        <PrinterIcon class="size-5" />
        <span>Drucken</span>
      </Button>
      <template v-if="bearbeitbar">
        <Button
          color="secondary"
          class="flex items-center"
          @click="blende = 'buchung'"
        >
          <PlusIcon class="size-5" />
          <span>Buchung eintragen</span>
        </Button>
        <Button
          class="flex items-center"
          @click="zaehlen()"
        >
          <CalculatorIcon class="size-5" />
          <span>Kasse zählen</span>
        </Button>
      </template>
    </template>

    <Loading v-if="!kasse" />
    <div
      v-else
      class="grid grid-cols-1 items-start gap-5 xl:grid-cols-seitenspalte"
    >
      <div class="min-w-0">
        <Kassenbuch
          :kasse="kasse"
          :buch="buch"
        />
        <p class="mb-0 mt-4 text-slate-600 dark:text-gray-400">
          Gebuchte Zeilen lassen sich nicht ändern. Fehler werden mit einer Gegenbuchung berichtigt.
        </p>
      </div>
      <div class="flex min-w-0 flex-col gap-5">
        <Card
          title="Soll in der Kasse"
          :edit-label="bearbeitbar ? 'Kasse einrichten' : undefined"
          @edit="blende = 'einrichten'"
        >
          <p class="mb-4 text-3xl font-bold">{{ formatCent(buch.bestand) }}</p>
          <DatenListe :daten="daten" />
        </Card>
        <Card
          title="Zählungen"
          description="Einmal am Tag, zu zweit"
        >
          <p
            v-if="tage.length === 0"
            class="mb-0"
          >
            Die Veranstaltung hat noch nicht begonnen.
          </p>
          <ul
            v-else
            class="mb-0 list-none pl-0"
          >
            <li
              v-for="{ datum, zaehlung, differenz } in tage"
              :key="datum"
              class="flex items-center justify-between gap-3 border-t border-gray-200 py-2.5 dark:border-gray-700"
            >
              <span class="min-w-0">
                <span class="block font-medium">{{ dayjs(datum).format('dddd') }}</span>
                <span class="block text-sm text-slate-600 dark:text-gray-400">
                  <span class="sr-only">{{ formatDate(new Date(datum)) }},</span>
                  {{ zaehlung ? `gezählt ${formatCent(zaehlung.gezaehlt)}` : 'noch nicht gezählt' }}
                </span>
              </span>
              <Badge
                v-if="zaehlung"
                :color="differenz === 0 ? 'secondary' : 'warning'"
                :text="differenz === 0 ? 'Stimmt' : `${formatCent(differenz, { vorzeichen: true })} Differenz`"
              />
              <Button
                v-else-if="bearbeitbar"
                color="secondary"
                klein
                @click="zaehlen(datum)"
                >Zählen</Button
              >
            </li>
          </ul>
        </Card>
      </div>
    </div>

    <template v-if="kasse && veranstaltungId">
      <BuchungNeuSheet
        v-if="blende === 'buchung'"
        zahlweg="KASSE"
        @close="blende = undefined"
      />
      <KasseZaehlenSheet
        v-if="blende === 'zaehlen'"
        :key="zaehltag.getTime()"
        :veranstaltung-id="veranstaltungId"
        :soll="buch.bestand"
        :datum="zaehltag"
        @close="blende = undefined"
      />
      <KasseSheet
        v-if="blende === 'einrichten'"
        :veranstaltung-id="veranstaltungId"
        :kasse="kasse"
        @close="blende = undefined"
      />
      <DruckSeite
        v-if="druckt"
        titel="Kassenbuch"
        :untertitel="`${kasse.veranstaltung.name}, Barkasse`"
      >
        <Kassenbuch
          :kasse="kasse"
          :buch="buch"
        />
        <div class="mt-16 grid grid-cols-2 gap-12">
          <span class="border-t border-slate-500 pt-1">Datum, Unterschrift Kasse</span>
          <span class="border-t border-slate-500 pt-1">Datum, Unterschrift Leitung</span>
        </div>
      </DruckSeite>
    </template>
  </FinanzenRahmen>
</template>
