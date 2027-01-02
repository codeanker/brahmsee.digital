<script setup lang="ts">
import { laufAenderungNamen } from '@codeanker/api'
import { formatCent, formatDate } from '@codeanker/helpers'
import { ArrowDownTrayIcon, LockClosedIcon, MagnifyingGlassIcon, PlusIcon, ReceiptRefundIcon } from '@heroicons/vue/24/outline'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'

import { apiClient } from '@/api'
import Auswahl from '@/components/BasicInputs/Auswahl.vue'
import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import Kennzahlen from '@/components/UIComponents/Kennzahlen.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import MengenTabelle from '@/components/UIComponents/MengenTabelle.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import { exportLink } from '@/helpers/exportLink'
import { mehrzahl } from '@/helpers/mehrzahl'
import FinanzenRahmen from './FinanzenRahmen.vue'
import { genau, useFinanzrechte, type Laeufe } from './useFinanzen'

const router = useRouter()
const queryClient = useQueryClient()
const { veranstaltungId, bearbeitbar, darfHier } = useFinanzrechte()
const { data: abrechnung } = useQuery({
  queryKey: ['abrechnung', 'list', veranstaltungId],
  queryFn: () => apiClient.abrechnung.list.query({ veranstaltungId: veranstaltungId.value! }),
  enabled: computed(() => !!veranstaltungId.value && darfHier('finanzen.ansehen')),
  meta: { seite: true },
})

type Lauf = Laeufe['laeufe'][number]
const laeufe = computed(() => abrechnung.value?.laeufe ?? [])
const entwurf = computed(() => laeufe.value.find(({ stand }) => stand === 'ENTWURF'))
const summe = (liste: Lauf[], feld: 'betrag' | 'storno') => liste.reduce((n, lauf) => n + lauf[feld], 0)
const zahlen = computed(() => {
  const fest = laeufe.value.filter(({ stand }) => stand === 'FESTGESCHRIEBEN')
  return [
    { text: 'festgeschrieben', wert: formatCent(summe(fest, 'betrag')) },
    ...(entwurf.value
      ? [
          {
            text: `im Entwurf des ${entwurf.value.nummer}. Laufs`,
            wert: formatCent(entwurf.value.betrag, { vorzeichen: true }),
            farbe: 'offen' as const,
          },
        ]
      : []),
    { text: 'davon Storno', wert: formatCent(summe(laeufe.value, 'storno')) },
  ]
})
const inhalt = (lauf: Lauf) => {
  const teile = [
    lauf.anmeldungen > 0 && 'alle bestätigten Anmeldungen',
    lauf.nachmeldungen > 0 && mehrzahl(lauf.nachmeldungen, 'Nachmeldung', 'Nachmeldungen'),
    lauf.abmeldungen > 0 && mehrzahl(lauf.abmeldungen, 'Abmeldung', 'Abmeldungen'),
    lauf.korrekturen > 0 && mehrzahl(lauf.korrekturen, 'Korrektur', 'Korrekturen'),
  ].filter(Boolean)
  return teile.length > 0 ? teile.join(', ') : 'seit dem letzten Lauf hat sich nichts geändert'
}
const zumLauf = (laufId: string) => ({ name: 'Finanzen Lauf', params: { veranstaltungId: veranstaltungId.value, laufId } })

const suche = ref('')
const nurLauf = ref('alle')
const aenderung = ref('alle')
const arten = Object.entries(laufAenderungNamen).map(([wert, text]) => ({ wert, text }))
const gliederungen = computed(() =>
  (abrechnung.value?.gliederungen ?? [])
    .filter(
      ({ name, jeLauf, arten }) =>
        name.toLowerCase().includes(suche.value.trim().toLowerCase()) &&
        (nurLauf.value === 'alle' || jeLauf[nurLauf.value] !== undefined) &&
        (aenderung.value === 'alle' || arten.includes(aenderung.value))
    )
    .map((zeile) => ({ ...zeile, zusammen: Object.values(zeile.jeLauf).reduce((n, betrag) => n + betrag, 0) }))
)
const unten = computed(() => ({
  personen: gliederungen.value.reduce((n, zeile) => n + zeile.personen, 0),
  beitraege: gliederungen.value.reduce((n, zeile) => n + zeile.beitraege, 0),
  tshirtStueck: gliederungen.value.reduce((n, zeile) => n + zeile.tshirtStueck, 0),
  tshirts: gliederungen.value.reduce((n, zeile) => n + zeile.tshirts, 0),
  zusammen: gliederungen.value.reduce((n, zeile) => n + zeile.zusammen, 0),
}))
const jeLauf = (laufId: string) => gliederungen.value.reduce((n, zeile) => n + (zeile.jeLauf[laufId] ?? 0), 0)
/** Spätere Läufe sind Unterschiede, dort zählt das Vorzeichen */
const betrag = (cent: number, lauf: Lauf) => (cent === 0 ? '–' : formatCent(cent, { vorzeichen: lauf.nummer > 1 }))

const { mutate: anlegen, isPending } = useSpeichern(
  () => apiClient.abrechnung.anlegen.mutate({ veranstaltungId: veranstaltungId.value! }),
  {
    laedt: [['abrechnung'], ['finanzen']],
    erfolg: 'Abrechnungslauf angelegt',
    fehler: 'Der Abrechnungslauf konnte nicht angelegt werden.',
    danach: ({ id }) => router.push(zumLauf(id)),
  }
)
/** Der Download setzt den Zeitpunkt des Exports */
const exportiert = () => setTimeout(() => queryClient.invalidateQueries({ queryKey: ['abrechnung'] }), 2000)
</script>

<template>
  <FinanzenRahmen beschreibung="Beträge je Gliederung berechnen, festschreiben und an das Rechnungsprogramm übergeben.">
    <template #aktionen>
      <Button
        v-if="darfHier('einstellungen.ansehen')"
        color="secondary"
        class="flex items-center"
        :to="{ name: 'Verwaltung Veranstaltung Storno', params: { veranstaltungId } }"
      >
        <ReceiptRefundIcon class="size-5" />
        <span>Storno-Regeln</span>
      </Button>
      <Button
        v-if="bearbeitbar"
        class="flex items-center"
        :disabled="isPending || !abrechnung || !!entwurf"
        :title="entwurf ? `Der ${entwurf.nummer}. Lauf ist noch ein Entwurf` : undefined"
        @click="anlegen()"
      >
        <PlusIcon class="size-5" />
        <span>Abrechnungslauf anlegen</span>
      </Button>
    </template>

    <Loading v-if="!abrechnung" />
    <p v-else-if="laeufe.length === 0">
      Noch gibt es keinen Abrechnungslauf. Der erste enthält alle bestätigten Anmeldungen, jeder weitere nur, was sich danach geändert hat.
    </p>
    <template v-else>
      <Kennzahlen :zahlen="zahlen" />
      <MengenTabelle label="Abrechnungsläufe">
        <thead>
          <tr>
            <th scope="col">Lauf</th>
            <th scope="col" class="nur-breit">Datum</th>
            <th
              scope="col"
              class="nur-breit !text-right"
            >
              Gliederungen
            </th>
            <th
              scope="col"
              class="!text-right"
            >
              Betrag
            </th>
            <th scope="col" class="nur-breit">Stand</th>
            <th scope="col"><span class="sr-only">Aktionen</span></th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(lauf, i) in laeufe"
            :key="lauf.id"
            :class="{ hinterlegt: i % 2 === 1 }"
          >
            <th scope="row">
              <RouterLink
                :to="zumLauf(lauf.id)"
                class="font-medium text-primary-700 underline dark:text-primary-400"
                >{{ lauf.nummer }}. Abrechnungslauf</RouterLink
              >
              <span class="block text-sm text-gray-600 dark:text-gray-400">{{ inhalt(lauf) }}</span>
              <span class="nur-schmal text-sm text-gray-600 dark:text-gray-400">{{ formatDate(lauf.datum) }}, {{ lauf.stand === 'ENTWURF' ? 'Entwurf' : 'festgeschrieben' }}</span>
            </th>
            <td class="nur-breit">{{ formatDate(lauf.datum) }}</td>
            <td class="nur-breit !text-right">{{ lauf.gliederungen }}</td>
            <td class="whitespace-nowrap !text-right">{{ formatCent(lauf.betrag) }}</td>
            <td class="nur-breit">
              <Badge
                v-if="lauf.stand === 'ENTWURF'"
                color="warning"
                text="Entwurf"
              />
              <Badge
                v-else
                color="secondary"
                ><LockClosedIcon class="mr-1.5 size-3.5" />Festgeschrieben</Badge
              >
            </td>
            <td class="!text-right">
              <Button
                v-if="lauf.stand === 'ENTWURF'"
                :to="zumLauf(lauf.id)"
                >{{ bearbeitbar ? 'Prüfen' : 'Ansehen' }}</Button
              >
              <a
                v-else
                :href="exportLink('csv/abrechnungslauf', { lauf: lauf.id, veranstaltungId })"
                download
                class="inline-flex items-center gap-2 rounded-lg bg-primary-200 px-4 py-2 font-medium leading-5 text-primary-800 hover:bg-primary-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-700"
                :aria-label="`${lauf.nummer}. Lauf für das Rechnungsprogramm laden`"
                @click="exportiert"
              >
                <ArrowDownTrayIcon class="size-5" />
                Export
              </a>
            </td>
          </tr>
        </tbody>
      </MengenTabelle>

      <h2 class="mb-4 mt-8 text-lg font-semibold">Nach Gliederung</h2>
      <div class="mb-4 flex flex-wrap gap-2">
        <label class="relative w-full sm:w-[276px]">
          <span class="sr-only">Gliederung suchen</span>
          <MagnifyingGlassIcon
            class="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-gray-600 dark:text-gray-400"
            aria-hidden="true"
          />
          <input
            v-model="suche"
            type="search"
            placeholder="Gliederung suchen"
            class="!h-9 w-full !rounded-lg !border-gray-300 !bg-white !py-0 !pl-10 !pr-3 !text-base dark:!border-gray-600 dark:!bg-transparent"
          />
        </label>
        <div class="w-full sm:w-44">
          <Auswahl
            :wert="nurLauf"
            label="Lauf"
            :optionen="[{ wert: 'alle', text: 'Alle Läufe' }, ...laeufe.map(({ id, nummer }) => ({ wert: id, text: `Im ${nummer}. Lauf` }))]"
            @waehlen="(neu) => (nurLauf = neu)"
          />
        </div>
        <div class="w-full sm:w-44">
          <Auswahl
            :wert="aenderung"
            label="Änderung"
            :optionen="[{ wert: 'alle', text: 'Alle Änderungen' }, ...arten]"
            @waehlen="(neu) => (aenderung = neu)"
          />
        </div>
      </div>
      <MengenTabelle label="Beträge nach Gliederung">
        <thead>
          <tr>
            <th scope="col">Gliederung</th>
            <th
              scope="col"
              class="nur-breit w-28 !text-right"
            >
              Personen im 1. Lauf
            </th>
            <th
              v-for="name in ['Beiträge', 'T-Shirts', 'Betrag T-Shirts']"
              :key="name"
              scope="col"
              class="nur-breit !text-right"
            >
              {{ name }}
            </th>
            <th
              v-for="lauf in laeufe"
              :key="lauf.id"
              scope="col"
              class="!text-right"
              :class="{ 'nur-breit': lauf !== laeufe.at(-1) }"
            >
              {{ lauf.nummer }}. Lauf{{ lauf.stand === 'ENTWURF' ? ', Entwurf' : '' }}
            </th>
            <th
              scope="col"
              class="!text-right"
            >
              Zusammen
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(zeile, i) in gliederungen"
            :key="zeile.edv"
            class="[&>*]:!py-2"
            :class="{ hinterlegt: i % 2 === 1 }"
          >
            <th
              scope="row"
              class="!font-medium"
            >
              {{ zeile.name }}
            </th>
            <td class="nur-breit !text-right">{{ zeile.personen || '–' }}</td>
            <td class="nur-breit whitespace-nowrap !text-right">{{ genau(zeile.beitraege) }}</td>
            <td class="nur-breit !text-right">{{ zeile.tshirtStueck || '–' }}</td>
            <td class="nur-breit whitespace-nowrap !text-right">{{ genau(zeile.tshirts) }}</td>
            <td
              v-for="lauf in laeufe"
              :key="lauf.id"
              class="whitespace-nowrap !text-right"
              :class="{ 'nur-breit': lauf !== laeufe.at(-1) }"
            >
              <RouterLink
                v-if="lauf.stand === 'ENTWURF' && zeile.jeLauf[lauf.id]"
                :to="zumLauf(lauf.id)"
                class="text-primary-700 underline dark:text-primary-400"
                >{{ betrag(zeile.jeLauf[lauf.id]!, lauf) }}</RouterLink
              >
              <template v-else>{{ betrag(zeile.jeLauf[lauf.id] ?? 0, lauf) }}</template>
            </td>
            <td class="whitespace-nowrap !text-right !font-semibold">{{ formatCent(zeile.zusammen) }}</td>
          </tr>
        </tbody>
        <tfoot>
          <tr class="summe hinterlegt">
            <th scope="row">Zusammen</th>
            <td class="nur-breit !text-right">{{ unten.personen }}</td>
            <td class="nur-breit whitespace-nowrap !text-right">{{ genau(unten.beitraege) }}</td>
            <td class="nur-breit !text-right">{{ unten.tshirtStueck }}</td>
            <td class="nur-breit whitespace-nowrap !text-right">{{ genau(unten.tshirts) }}</td>
            <td
              v-for="lauf in laeufe"
              :key="lauf.id"
              class="whitespace-nowrap !text-right"
              :class="{ 'nur-breit': lauf !== laeufe.at(-1) }"
            >
              {{ betrag(jeLauf(lauf.id), lauf) }}
            </td>
            <td class="whitespace-nowrap !text-right">{{ formatCent(unten.zusammen) }}</td>
          </tr>
        </tfoot>
      </MengenTabelle>
    </template>
  </FinanzenRahmen>
</template>
