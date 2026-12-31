<script setup lang="ts">
import { rechneArtikel } from '@codeanker/api'
import { dayjs, formatCent } from '@codeanker/helpers'
import { ClipboardDocumentListIcon, EllipsisVerticalIcon, PlusIcon, PrinterIcon, ScaleIcon } from '@heroicons/vue/24/outline'
import { computed, ref } from 'vue'

import { apiClient } from '@/api'
import ActionMenu from '@/components/UIComponents/ActionMenu.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import DruckSeite from '@/components/UIComponents/DruckSeite.vue'
import Kennzahlen from '@/components/UIComponents/Kennzahlen.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import MengenTabelle from '@/components/UIComponents/MengenTabelle.vue'
import { useDrucken } from '@/composables/useDrucken'
import { useSpeichern } from '@/composables/useSpeichern'
import FinanzenRahmen from './FinanzenRahmen.vue'
import KioskArtikelDialog from './KioskArtikelDialog.vue'
import KioskRestDialog from './KioskRestDialog.vue'
import KioskTagDialog from './KioskTagDialog.vue'
import SummenListe from './SummenListe.vue'
import { genau, useFinanzen, useFinanzrechte, type Kiosk } from './useFinanzen'

const { veranstaltungId, darfHier } = useFinanzrechte()
const { data: kiosk } = useFinanzen('kiosk')
const { druckt, drucken } = useDrucken()
const bearbeitbar = computed(() => darfHier('kiosk.bearbeiten'))

const artikel = computed(() => (kiosk.value?.artikel ?? []).map((eintrag) => ({ ...eintrag, ...rechneArtikel(eintrag) })))
const lautWare = computed(() => artikel.value.reduce((n, { einnahme }) => n + einnahme, 0))
const ueberschuss = computed(() => artikel.value.reduce((n, eintrag) => n + eintrag.ueberschuss, 0))
const eingenommen = computed(() => (kiosk.value?.abschluesse ?? []).reduce((n, { einnahmen }) => n + einnahmen, 0))
const gezaehlt = computed(() => artikel.value.length > 0 && artikel.value.every(({ rest }) => rest !== null))
const differenz = computed(() => eingenommen.value - lautWare.value)

const tagText = (datum: Date) => dayjs(datum).format('YYYY-MM-DD')
/** Tage bis heute, die noch niemand abgeschlossen hat. Nach dem Ende lässt sich der Abbau noch nachtragen. */
const offeneTage = computed(() => {
  if (!kiosk.value) return []
  const { veranstaltung, abschluesse } = kiosk.value
  const fertig = new Set(abschluesse.map(({ datum }) => tagText(datum)))
  const tage: string[] = []
  const heute = tagText(new Date())
  for (let tag = dayjs(veranstaltung.beginn); !tag.isAfter(veranstaltung.ende, 'day'); tag = tag.add(1, 'day')) {
    const text = tag.format('YYYY-MM-DD')
    if (text <= heute && !fertig.has(text)) tage.push(text)
  }
  return tage
})

const zahlen = computed(() => {
  const { eingekauft, geplant } = kiosk.value!
  const ergebnis = eingenommen.value - eingekauft
  return [
    { text: 'eingenommen', wert: formatCent(eingenommen.value) },
    { text: 'Ware eingekauft', wert: formatCent(eingekauft) },
    { text: 'Überschuss', wert: formatCent(ergebnis), farbe: ergebnis < 0 ? ('schlecht' as const) : ('gut' as const) },
    ...(geplant === null ? [] : [{ text: 'Überschuss geplant', wert: formatCent(geplant, { ganz: true }) }]),
  ]
})

const blende = ref<{ art: 'tag' | 'rest' | 'artikel'; artikel?: Kiosk['artikel'][number] }>()
const zurueck = ref<Kiosk['abschluesse'][number]>()
const { mutate: nimmZurueck } = useSpeichern(
  (id: string) => apiClient.finanzen.kioskAbschlussZuruecknehmen.mutate({ veranstaltungId: veranstaltungId.value!, id }),
  { laedt: [['finanzen']], erfolg: 'Abschluss zurückgenommen', fehler: 'Der Abschluss konnte nicht zurückgenommen werden.' }
)
/** Ohne die berechneten Werte, die der Server nicht kennt */
const roh = (id: string) => kiosk.value?.artikel.find((eintrag) => eintrag.id === id)
const spalten = [
  { name: 'Einkauf', breit: true },
  { name: 'Preis' },
  { name: 'Gekauft', breit: true },
  { name: 'Rest', breit: true },
  { name: 'Verkauft' },
  { name: 'Einnahme laut Ware', breit: true },
  { name: 'Überschuss' },
]
</script>

<template>
  <FinanzenRahmen
    beschreibung="Ware, Preise und Tagesabschlüsse. Einkauf und Einnahmen laufen in Plan und Ist unter dem Posten Kiosk."
  >
    <template #aktionen>
      <Button
        v-if="artikel.length > 0"
        color="secondary"
        class="flex items-center"
        @click="drucken('seite')"
      >
        <PrinterIcon class="size-5" />
        <span>Preisliste drucken</span>
      </Button>
      <Button
        v-if="bearbeitbar"
        class="flex items-center"
        :disabled="offeneTage.length === 0"
        :title="offeneTage.length === 0 ? 'Kein Tag ist offen' : undefined"
        @click="blende = { art: 'tag' }"
      >
        <ScaleIcon class="size-5" />
        <span>Tag abschließen</span>
      </Button>
    </template>

    <Loading v-if="!kiosk" />
    <template v-else>
      <Kennzahlen :zahlen="zahlen" />
      <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-seitenspalte">
        <section
          class="min-w-0"
          aria-label="Artikel"
        >
          <div class="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 class="mb-0 text-lg font-semibold">Artikel</h2>
            <div
              v-if="bearbeitbar"
              class="flex flex-wrap gap-2"
            >
              <Button
                v-if="artikel.length > 0"
                color="secondary"
                class="flex items-center"
                @click="blende = { art: 'rest' }"
              >
                <ClipboardDocumentListIcon class="size-5" />
                <span>Restbestand eintragen</span>
              </Button>
              <Button
                color="secondary"
                class="flex items-center"
                @click="blende = { art: 'artikel' }"
              >
                <PlusIcon class="size-5" />
                <span>Artikel</span>
              </Button>
            </div>
          </div>
          <p v-if="artikel.length === 0">Noch gibt es keine Artikel.</p>
          <MengenTabelle
            v-else
            label="Artikel im Kiosk"
          >
            <thead>
              <tr>
                <th scope="col">Artikel</th>
                <th
                  v-for="{ name, breit } in spalten"
                  :key="name"
                  scope="col"
                  class="!text-right"
                  :class="{ 'nur-breit': breit }"
                >
                  {{ name }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(eintrag, i) in artikel"
                :key="eintrag.id"
                :class="{ hinterlegt: i % 2 === 1 }"
              >
                <th scope="row">
                  <button
                    v-if="bearbeitbar"
                    type="button"
                    class="text-left font-medium text-primary-700 underline dark:text-primary-400"
                    @click="blende = { art: 'artikel', artikel: roh(eintrag.id) }"
                  >
                    {{ eintrag.name }}
                  </button>
                  <template v-else>{{ eintrag.name }}</template>
                </th>
                <td class="nur-breit whitespace-nowrap !text-right">{{ formatCent(eintrag.einkauf) }}</td>
                <td class="whitespace-nowrap !text-right">{{ formatCent(eintrag.preis) }}</td>
                <td class="nur-breit !text-right">{{ eintrag.gekauft }}</td>
                <td class="nur-breit !text-right">{{ eintrag.rest ?? '–' }}</td>
                <td class="!text-right">{{ eintrag.verkauft ?? '–' }}</td>
                <td class="nur-breit whitespace-nowrap !text-right">{{ genau(eintrag.einnahme) }}</td>
                <td class="whitespace-nowrap !text-right !font-medium">{{ genau(eintrag.ueberschuss) }}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr class="summe hinterlegt">
                <th scope="row">Zusammen</th>
                <td
                  v-for="{ name, breit } in spalten.slice(0, 5)"
                  :key="name"
                  :class="{ 'nur-breit': breit }"
                />
                <td class="nur-breit whitespace-nowrap !text-right">{{ genau(lautWare) }}</td>
                <td class="whitespace-nowrap !text-right">{{ genau(ueberschuss) }}</td>
              </tr>
            </tfoot>
          </MengenTabelle>
        </section>

        <div class="flex min-w-0 flex-col gap-5">
          <Card
            title="Tagesabschlüsse"
            :description="kiosk.wechselgeld > 0 ? `Ohne ${formatCent(kiosk.wechselgeld, { ganz: kiosk.wechselgeld % 100 === 0 })} Wechselgeld` : undefined"
          >
            <p
              v-if="kiosk.abschluesse.length === 0"
              class="mb-0"
            >
              Noch ist kein Tag abgeschlossen.
            </p>
            <ul
              v-else
              class="mb-0 list-none pl-0"
            >
              <li
                v-for="abschluss in kiosk.abschluesse"
                :key="abschluss.id"
                class="flex items-center gap-2 border-t border-gray-200 py-2.5 dark:border-gray-700"
              >
                <span class="grow">{{ dayjs(abschluss.datum).format('dddd, D. MMMM') }}</span>
                <span class="whitespace-nowrap font-semibold">{{ formatCent(abschluss.einnahmen) }}</span>
                <ActionMenu
                  v-if="bearbeitbar"
                  :items="[{ name: 'Zurücknehmen', danger: true, onSelect: () => (zurueck = abschluss) }]"
                >
                  <button
                    type="button"
                    class="-mr-1 rounded p-1 text-slate-600 hover:text-primary-700 dark:text-gray-400"
                    :aria-label="`Aktionen für ${dayjs(abschluss.datum).format('dddd')}`"
                  >
                    <EllipsisVerticalIcon class="size-5" />
                  </button>
                </ActionMenu>
              </li>
              <li class="flex justify-between gap-3 border-t border-slate-300 pt-2.5 font-semibold dark:border-gray-600">
                <span>Zusammen</span>
                <span :class="{ 'pr-8': bearbeitbar }">{{ formatCent(eingenommen) }}</span>
              </li>
            </ul>
          </Card>
          <Card
            title="Passt die Kasse zur Ware?"
            description="Differenz durch Schwund oder Wechselgeld"
          >
            <SummenListe
              v-if="gezaehlt"
              :zeilen="[
                { name: 'Laut verkaufter Ware', wert: formatCent(lautWare) },
                { name: 'Gezählte Einnahmen', wert: formatCent(eingenommen) },
                { name: 'Differenz', wert: formatCent(differenz, { vorzeichen: true }), farbe: differenz < 0 ? 'schlecht' : 'gut' },
              ]"
            />
            <p
              v-else
              class="mb-0"
            >
              Das steht fest, sobald für jeden Artikel der Restbestand eingetragen ist.
            </p>
          </Card>
        </div>
      </div>

      <template v-if="veranstaltungId">
        <KioskTagDialog
          v-if="blende?.art === 'tag'"
          :veranstaltung-id="veranstaltungId"
          :tage="offeneTage"
          :vorgabe="kiosk.wechselgeld"
          @close="blende = undefined"
        />
        <KioskRestDialog
          v-if="blende?.art === 'rest'"
          :veranstaltung-id="veranstaltungId"
          :artikel="kiosk.artikel"
          @close="blende = undefined"
        />
        <KioskArtikelDialog
          v-if="blende?.art === 'artikel'"
          :key="blende.artikel?.id"
          :veranstaltung-id="veranstaltungId"
          :alle="kiosk.artikel"
          :artikel="blende.artikel"
          @close="blende = undefined"
        />
      </template>
      <ConfirmDialog
        :open="zurueck !== undefined"
        title="Abschluss zurücknehmen?"
        description="Der Tag lässt sich danach neu zählen. Im Kassenbuch steht eine Gegenbuchung."
        action="Zurücknehmen"
        @confirm="nimmZurueck(zurueck!.id)"
        @update:open="zurueck = undefined"
      />
      <DruckSeite
        v-if="druckt"
        titel="Kiosk"
        :untertitel="kiosk.veranstaltung.name"
      >
        <table class="w-full text-[20pt] leading-relaxed">
          <tbody>
            <tr
              v-for="{ id, name, preis } in artikel"
              :key="id"
              class="border-b border-slate-300"
            >
              <th
                scope="row"
                class="py-2 text-left font-normal"
              >
                {{ name }}
              </th>
              <td class="whitespace-nowrap py-2 text-right font-bold">{{ formatCent(preis) }}</td>
            </tr>
          </tbody>
        </table>
      </DruckSeite>
    </template>
  </FinanzenRahmen>
</template>
