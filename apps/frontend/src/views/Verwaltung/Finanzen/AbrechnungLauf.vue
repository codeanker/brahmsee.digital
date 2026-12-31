<script setup lang="ts">
import { dayjs, formatCent } from '@codeanker/helpers'
import { ArrowDownTrayIcon, CheckIcon, LockClosedIcon, PlusIcon, TableCellsIcon, UsersIcon } from '@heroicons/vue/24/outline'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref, useTemplateRef, watchEffect } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { apiClient } from '@/api'
import BasicCheckbox from '@/components/BasicInputs/BasicCheckbox.vue'
import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import DatenListe from '@/components/UIComponents/DatenListe.vue'
import Dialog from '@/components/UIComponents/Dialog.vue'
import ExportKnopf from '@/components/UIComponents/ExportKnopf.vue'
import Hinweis from '@/components/UIComponents/Hinweis.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import MengenTabelle from '@/components/UIComponents/MengenTabelle.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { useSpeichern } from '@/composables/useSpeichern'
import { exportLink } from '@/helpers/exportLink'
import { mehrzahl } from '@/helpers/mehrzahl'
import LaufAngaben from './LaufAngaben.vue'
import LaufBetragDialog from './LaufBetragDialog.vue'
import LaufTabelle from './LaufTabelle.vue'
import SummenListe from './SummenListe.vue'
import { useFinanzrechte, type Lauf } from './useFinanzen'

const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()
const { veranstaltungId, darfHier, bearbeitbar } = useFinanzrechte()

const laufId = computed(() => String(route.params.laufId))
const { data: lauf } = useQuery({
  queryKey: ['abrechnung', 'get', laufId],
  queryFn: () => apiClient.abrechnung.get.query({ id: laufId.value }),
  enabled: computed(() => !!route.params.laufId),
  meta: { seite: true },
})
const titel = computed(() => (lauf.value ? `${lauf.value.nummer}. Abrechnungslauf` : 'Abrechnungslauf'))
const { setTitle } = useRouteTitle()
watchEffect(() => setTitle(titel.value))

const entwurf = computed(() => lauf.value?.stand === 'ENTWURF')
const gliederungen = computed(() => new Set(lauf.value?.positionen.map(({ gliederungEdv }) => gliederungEdv)).size)
const beschreibung = computed(() => {
  if (!lauf.value) return undefined
  const { vorige, summen } = lauf.value
  if (!entwurf.value) return `${mehrzahl(gliederungen.value, 'Gliederung', 'Gliederungen')}, ${formatCent(summen.ergebnis)}`
  return vorige
    ? `Alles, was sich seit dem ${vorige.nummer}. Lauf am ${dayjs(vorige.rechnungsdatum).format('D. MMMM')} geändert hat. Jeder Betrag lässt sich hier noch ändern.`
    : 'Alle bestätigten Anmeldungen. Jeder Betrag lässt sich hier noch ändern.'
})
const schritte = computed(() => {
  const erreicht = entwurf.value ? 0 : lauf.value?.exportiertAm ? 3 : 2
  return ['Prüfen', 'Festschreiben', 'Exportieren'].map((name, i) => ({ name, fertig: i < erreicht, aktiv: i === erreicht }))
})

const plus = (cent: number) => formatCent(cent, { vorzeichen: true })
const rechnungen = computed(() => {
  const { rechnungen: anzahl, gutschriften } = lauf.value!.summen
  return [anzahl > 0 && mehrzahl(anzahl, 'Rechnung', 'Rechnungen'), gutschriften > 0 && mehrzahl(gutschriften, 'Gutschrift', 'Gutschriften')].filter(Boolean)
})
const summen = computed(() => {
  const { beitraege, abgemeldete, storno, tshirts, ergebnis } = lauf.value!.summen
  return [
    { name: lauf.value!.vorige ? 'Nachmeldungen und Korrekturen' : 'Beiträge', wert: plus(beitraege) },
    ...(abgemeldete === 0 ? [] : [{ name: 'Beiträge der Abgemeldeten', wert: plus(abgemeldete) }]),
    { name: 'Storno', wert: plus(storno) },
    ...(tshirts === 0 ? [] : [{ name: 'T-Shirts', wert: plus(tshirts) }]),
    { name: 'Ergebnis', wert: plus(ergebnis), gross: true },
  ]
})
const ohneEmail = computed(() => {
  const { positionen, empfaenger } = lauf.value!
  const namen = positionen.filter((p) => p.ohneEmail).map((p) => (empfaenger === 'GLIEDERUNG' ? p.gliederungName : p.person))
  return Array.from(new Set(namen))
})
const abweichungen = computed(() => lauf.value?.positionen.filter(({ abweichend }) => abweichend).length ?? 0)

const blende = ref<{ position?: Lauf['positionen'][number]; betrag?: number }>()
/** Ein abgebrochenes Ändern soll im Feld wieder den alten Betrag zeigen */
const stand = ref(0)
function schliessen() {
  blende.value = undefined
  stand.value += 1
}

const laedt = [['abrechnung'], ['finanzen']]
const { mutate: verwerfen } = useSpeichern(() => apiClient.abrechnung.verwerfen.mutate({ id: laufId.value }), {
  // Der Lauf selbst ist weg, nur die Liste lädt neu
  laedt: [['abrechnung', 'list'], ['finanzen']],
  erfolg: 'Entwurf verworfen',
  fehler: 'Der Entwurf konnte nicht verworfen werden.',
  danach: () => router.push({ name: 'Finanzen Abrechnung', params: { veranstaltungId: veranstaltungId.value } }),
})
const angabenOffen = ref(false)
const bestaetigt = ref(false)
const gleichLaden = ref(true)
const { mutate: festschreiben, isPending: schreibtFest } = useSpeichern(
  () => apiClient.abrechnung.festschreiben.mutate({ id: laufId.value, betrag: lauf.value!.summen.ergebnis }),
  {
    laedt,
    erfolg: 'Lauf festgeschrieben',
    fehler: 'Der Lauf konnte nicht festgeschrieben werden.',
    danach: () => {
      bestaetigt.value = false
      if (gleichLaden.value) csv.value?.click()
    },
  }
)
const csvLink = computed(() => exportLink('csv/abrechnungslauf', { lauf: laufId.value, veranstaltungId: veranstaltungId.value }))
const csv = useTemplateRef('csv')
/** Der Download setzt den Zeitpunkt des Exports */
const exportiert = () => setTimeout(() => queryClient.invalidateQueries({ queryKey: ['abrechnung'] }), 2000)

const wann = (datum: Date) => `${dayjs(datum).format('D. MMMM, HH:mm')} Uhr`
const verlauf = computed(() => {
  const { createdAt, von, festgeschriebenAm, festgeschriebenVon, exportiertAm } = lauf.value!
  return [
    { name: 'Angelegt', wert: [dayjs(createdAt).format('D. MMMM'), von].filter(Boolean).join(', ') },
    { name: 'Festgeschrieben', wert: festgeschriebenAm ? [wann(festgeschriebenAm), festgeschriebenVon].filter(Boolean).join(', ') : '–' },
    { name: 'Exportiert', wert: exportiertAm ? wann(exportiertAm) : 'noch nicht' },
  ]
})
const spalten = [
  'Mitgliedsnummer',
  'Rechnungsinkrement',
  'Rechnungsbezeichnung',
  'Positionsinkrement',
  'Positionsbezeichnung',
  'Menge',
  'Einzelpreis(Brutto)',
  'Datum',
  'Fälligkeit',
  'Empfänger-Email',
] as const
const zahlen: readonly string[] = ['Rechnungsinkrement', 'Positionsinkrement', 'Menge', 'Einzelpreis(Brutto)']
</script>

<template>
  <div>
    <PageHeader
      :title="titel"
      :description="beschreibung"
    >
      <template
        v-if="lauf"
        #badge
      >
        <Badge
          v-if="entwurf"
          color="warning"
          text="Entwurf"
        />
        <Badge
          v-else
          color="secondary"
          ><LockClosedIcon class="mr-1.5 size-3.5" />Festgeschrieben</Badge
        >
      </template>
      <template v-if="lauf && entwurf && bearbeitbar">
        <Button
          color="secondary"
          class="flex items-center"
          @click="blende = {}"
        >
          <PlusIcon class="size-5" />
          <span>Person hinzufügen</span>
        </Button>
        <ConfirmDialog
          title="Lauf verwerfen?"
          description="Der Entwurf wird gelöscht. Geänderte Beträge bleiben bei den Anmeldungen und stehen im nächsten Entwurf wieder."
          action="Verwerfen"
          @confirm="verwerfen()"
        >
          <Button color="outline">Lauf verwerfen</Button>
        </ConfirmDialog>
      </template>
      <a
        v-if="lauf && !entwurf"
        :href="csvLink"
        download
        class="flex items-center gap-2 rounded-lg bg-primary-700 px-4 py-[9px] font-medium leading-5 text-white hover:bg-primary-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-700 focus-visible:ring-offset-2"
        @click="exportiert"
      >
        <ArrowDownTrayIcon class="size-5" />
        Export herunterladen
      </a>
    </PageHeader>
    <a
      ref="csv"
      :href="csvLink"
      download
      hidden
      tabindex="-1"
      @click="exportiert"
      >Export</a
    >

    <Loading v-if="!lauf" />
    <template v-else>
      <ol class="mb-6 flex list-none flex-wrap gap-x-6 gap-y-2 pl-0">
        <li
          v-for="({ name, fertig, aktiv }, i) in schritte"
          :key="name"
          class="flex items-center gap-2.5"
          :class="fertig || aktiv ? 'font-medium' : 'text-slate-600 dark:text-gray-400'"
          :aria-current="aktiv ? 'step' : undefined"
        >
          <span
            class="flex size-7 items-center justify-center rounded-full text-sm font-semibold"
            :class="fertig || aktiv ? 'bg-primary-700 text-white' : 'bg-slate-100 dark:bg-slate-800'"
          >
            <CheckIcon
              v-if="fertig"
              class="size-4"
              aria-label="erledigt"
            />
            <template v-else>{{ i + 1 }}</template>
          </span>
          {{ name }}
        </li>
      </ol>

      <div
        v-if="entwurf"
        class="grid grid-cols-1 items-start gap-5 xl:grid-cols-seitenspalte"
      >
        <div class="min-w-0">
          <p v-if="lauf.positionen.length === 0">Seit dem letzten Lauf hat sich nichts geändert, hier steht niemand.</p>
          <LaufTabelle
            v-else
            :key="stand"
            :positionen="lauf.positionen"
            :bearbeitbar="bearbeitbar"
            @aendern="(position, betrag) => (blende = { position, betrag })"
          />
        </div>
        <div class="flex min-w-0 flex-col gap-5">
          <Card title="Zusammenfassung">
            <SummenListe :zeilen="summen" />
            <p class="mb-4 mt-2 text-slate-600 dark:text-gray-400">{{ rechnungen.join(' und ') }}</p>
            <Button
              v-if="darfHier('finanzen.festschreiben')"
              class="flex items-center"
              full
              :disabled="lauf.positionen.length === 0 || angabenOffen"
              :title="angabenOffen ? 'Erst die Angaben für den Export speichern' : undefined"
              @click="bestaetigt = true"
            >
              <LockClosedIcon class="size-5" />
              <span>Festschreiben</span>
            </Button>
          </Card>
          <Hinweis
            v-if="ohneEmail.length > 0"
            art="warnung"
          >
            <strong class="font-semibold">Ohne E-Mail-Adresse:</strong> {{ ohneEmail.slice(0, 5).join(', ')
            }}{{ ohneEmail.length > 5 ? ` und ${ohneEmail.length - 5} weitere` : '' }}, die Spalte „Empfänger-Email“ bleibt dort leer.
          </Hinweis>
          <LaufAngaben
            v-model:offen="angabenOffen"
            :lauf="lauf"
            :bearbeitbar="bearbeitbar"
          />
        </div>
      </div>

      <template v-else>
        <div class="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1.3fr_1fr]">
          <Card title="Dateien">
            <ul class="mb-0 list-none pl-0">
              <li class="flex flex-wrap items-center gap-3 border-t border-gray-200 py-3 dark:border-gray-700">
                <TableCellsIcon
                  class="size-6 shrink-0 text-primary-700 dark:text-primary-400"
                  aria-hidden="true"
                />
                <span class="min-w-40 grow basis-0">
                  <span class="block font-medium">Rechnungsimport.csv</span>
                  <span class="block text-sm text-slate-600 dark:text-gray-400">für das Rechnungsprogramm, gleicher Aufbau wie bisher</span>
                </span>
                <ExportKnopf
                  :href="csvLink"
                  @click="exportiert"
                  >CSV</ExportKnopf
                >
              </li>
              <li class="flex flex-wrap items-center gap-3 border-t border-gray-200 pt-3 dark:border-gray-700">
                <UsersIcon
                  class="size-6 shrink-0 text-primary-700 dark:text-primary-400"
                  aria-hidden="true"
                />
                <span class="min-w-40 grow basis-0">
                  <span class="block font-medium">Namenslisten</span>
                  <span class="block text-sm text-slate-600 dark:text-gray-400">je Gliederung eine Liste als Anlage zur Rechnung</span>
                </span>
                <ExportKnopf :href="exportLink('archive/namenslisten', { lauf: lauf.id, veranstaltungId })">ZIP</ExportKnopf>
              </li>
            </ul>
          </Card>
          <Card
            title="Verlauf"
            description="Änderungen sind nur über einen neuen Lauf möglich."
          >
            <DatenListe :daten="verlauf" />
          </Card>
        </div>

        <h2 class="mb-0 mt-7 text-lg font-semibold">Inhalt des Exports</h2>
        <p class="mb-3 text-slate-600 dark:text-gray-400">
          {{ lauf.vorschau.anzahl > 10 ? `Die ersten 10 von ${lauf.vorschau.anzahl} Zeilen.` : 'Alle Zeilen.' }}
          Die übrigen Spalten der Datei sind hier ausgeblendet.
        </p>
        <MengenTabelle label="Inhalt des Exports">
          <thead>
            <tr>
              <th
                v-for="spalte in spalten"
                :key="spalte"
                scope="col"
                class="text-sm"
                :class="{ '!text-right': zahlen.includes(spalte) }"
              >
                {{ spalte.replace('(', ' (').replace('nummer', '\u00ADnummer').replace('inkrement', '\u00ADinkrement').replace('bezeichnung', '\u00ADbezeichnung') }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(zeile, i) in lauf.vorschau.zeilen"
              :key="i"
              :class="{ hinterlegt: i % 2 === 1 }"
            >
              <td
                v-for="spalte in spalten"
                :key="spalte"
                class="text-sm"
                :class="{ '!text-right': zahlen.includes(spalte) }"
              >
                {{ zeile[spalte] }}
              </td>
            </tr>
          </tbody>
        </MengenTabelle>

        <h2 class="mb-3 mt-8 text-lg font-semibold">Personen</h2>
        <LaufTabelle
          :positionen="lauf.positionen"
          :bearbeitbar="false"
        />
      </template>

      <LaufBetragDialog
        v-if="blende"
        :lauf="lauf"
        :position="blende.position"
        :betrag="blende.betrag"
        @close="schliessen"
      />
      <Dialog
        v-if="bestaetigt"
        :title="`${titel} festschreiben?`"
        description="Danach lässt sich an diesem Lauf nichts mehr ändern. Spätere Nachmeldungen, Abmeldungen und Korrekturen kommen in den nächsten Lauf."
        schmal
        @close="bestaetigt = false"
      >
        <DatenListe
          :daten="[
            { name: lauf.empfaenger === 'GLIEDERUNG' ? 'Gliederungen' : 'Personen', wert: rechnungen.join(', ') || 'keine Rechnung' },
            { name: 'Betrag', wert: formatCent(lauf.summen.ergebnis) },
            { name: 'Von der Regel abweichend', wert: abweichungen === 0 ? 'niemand' : mehrzahl(abweichungen, 'Betrag', 'Beträge') },
          ]"
        />
        <BasicCheckbox
          v-model="gleichLaden"
          label="Export für das Rechnungsprogramm gleich herunterladen"
          class="mt-4"
        />
        <template #aktionen>
          <Button
            color="outline"
            @click="bestaetigt = false"
            >Abbrechen</Button
          >
          <Button
            class="flex items-center"
            :disabled="schreibtFest"
            @click="festschreiben()"
          >
            <LockClosedIcon class="size-5" />
            <span>Festschreiben</span>
          </Button>
        </template>
      </Dialog>
    </template>
  </div>
</template>
