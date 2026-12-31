<script setup lang="ts">
import { rechneBedarf } from '@codeanker/api'
import { formatDate } from '@codeanker/helpers'
import { ArrowDownTrayIcon, CheckIcon, EnvelopeIcon, ExclamationTriangleIcon, PencilSquareIcon, PlusIcon } from '@heroicons/vue/24/outline'
import { computed } from 'vue'

import { apiClient } from '@/api'
import ZahlFeld from '@/components/BasicInputs/ZahlFeld.vue'
import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import DatenListe from '@/components/UIComponents/DatenListe.vue'
import Kennzahlen from '@/components/UIComponents/Kennzahlen.vue'
import MengenTabelle from '@/components/UIComponents/MengenTabelle.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import { exportLink } from '@/helpers/exportLink'
import { mehrzahl } from '@/helpers/mehrzahl'
import { nachAlter, spalte, type Fenster, type Tshirts } from './useTshirts'

const props = defineProps<{ tshirts: Tshirts; bearbeitbar: boolean }>()
const emit = defineEmits<{ fenster: [Fenster] }>()

const bedarf = computed(() => rechneBedarf(props.tshirts.groessen, props.tshirts.gruppen))
const summen = computed(() => ({
  teilnehmende: spalte(bedarf.value, 'teilnehmende'),
  crew: spalte(bedarf.value, 'crew'),
  reserve: spalte(bedarf.value, 'reserve'),
  zusammen: spalte(bedarf.value, 'zusammen'),
}))
const bestellt = computed(() => props.tshirts.buchungen.some(({ art }) => art === 'BESTELLUNG'))
const ohneGroesse = computed(() => spalte(props.tshirts.gruppen, 'ohneGroesse'))
const tag = (datum: Date | null) => (datum ? formatDate(datum) : 'nicht eingetragen')
const daten = computed(() => {
  const { bestellschluss, druckerei, lieferungBis } = props.tshirts.angebot
  return [
    { name: 'Stückzahl', wert: String(summen.value.zusammen) },
    { name: 'Bestellschluss', wert: tag(bestellschluss) },
    { name: 'Druckerei', wert: druckerei ?? 'nicht eingetragen' },
    { name: 'Lieferung bis', wert: tag(lieferungBis) },
  ]
})

const { mutate: setzeReserve } = useSpeichern(
  (input: { groesseId: string; reserve: number }) =>
    apiClient.tshirt.reserve.mutate({ veranstaltungId: props.tshirts.angebot.veranstaltungId, ...input }),
  { laedt: [['tshirt']], fehler: 'Die Reserve konnte nicht gespeichert werden.' }
)
const { mutate: nachfragen, isPending: fragt } = useSpeichern(
  () => apiClient.tshirt.nachfragen.mutate({ veranstaltungId: props.tshirts.angebot.veranstaltungId }),
  {
    laedt: [],
    erfolg: ({ verschickt, ausgelassen }) =>
      `${mehrzahl(verschickt, 'E-Mail', 'E-Mails')} verschickt${ausgelassen > 0 ? `, ${mehrzahl(ausgelassen, 'Person', 'Personen')} ausgelassen` : ''}`,
    fehler: 'Die Nachfrage konnte nicht verschickt werden.',
  }
)
</script>

<template>
  <Kennzahlen
    :zahlen="[
      { text: 'von Teilnehmenden bestellt', wert: summen.teilnehmende },
      { text: 'für die Crew', wert: summen.crew },
      { text: 'Reserve', wert: summen.reserve },
      { text: 'zusammen', wert: summen.zusammen, farbe: 'gut' },
    ]"
  />
  <div class="grid items-start gap-5 xl:grid-cols-seitenspalte">
    <MengenTabelle
      label="Bedarf je Größe"
      class="max-md:[&_td]:!px-1.5 max-md:[&_th]:!px-1.5"
    >
      <thead>
        <tr>
          <th scope="col">Größe</th>
          <th
            v-for="name in ['Teil\u00ADnehmende', 'Crew', 'Reserve', 'Zu\u00ADsammen']"
            :key="name"
            scope="col"
            class="text-right"
          >
            {{ name }}
          </th>
        </tr>
      </thead>
      <tbody
        v-for="abschnitt in nachAlter(bedarf)"
        :key="abschnitt.name"
      >
        <tr class="gruppe">
          <th
            scope="rowgroup"
            colspan="5"
          >
            {{ abschnitt.name }}
          </th>
        </tr>
        <tr
          v-for="({ groesse, teilnehmende, crew, reserve, zusammen }, i) in abschnitt.zeilen"
          :key="groesse.id"
          :class="{ hinterlegt: i % 2 === 1 }"
        >
          <th
            scope="row"
            class="!font-medium"
          >
            {{ groesse.name }}
          </th>
          <td class="text-right">{{ teilnehmende }}</td>
          <td
            class="text-right"
            :class="{ 'text-slate-600 dark:text-gray-400': crew === 0 }"
          >
            {{ crew }}
          </td>
          <td class="!py-1.5 text-right">
            <ZahlFeld
              :model-value="reserve"
              :label="`Reserve in ${groesse.name}`"
              :max="10000"
              :disabled="!bearbeitbar"
              null-zeigen
              class="ml-auto block"
              breite="!w-14"
              @update:model-value="(wert) => setzeReserve({ groesseId: groesse.id, reserve: wert })"
            />
          </td>
          <td class="text-right font-semibold">{{ zusammen }}</td>
        </tr>
      </tbody>
      <tfoot>
        <tr class="summe hinterlegt">
          <th scope="row">Zusammen</th>
          <td class="text-right">{{ summen.teilnehmende }}</td>
          <td class="text-right">{{ summen.crew }}</td>
          <td class="text-right">{{ summen.reserve }}</td>
          <td class="text-right">{{ summen.zusammen }}</td>
        </tr>
      </tfoot>
    </MengenTabelle>

    <div class="flex min-w-0 flex-col gap-5">
      <Card
        title="Bestellung"
        :description="
          bestellt
            ? 'Die Größen sind gesperrt. Änderungen gehen nur noch über die Reserve.'
            : 'Danach sind die Größen gesperrt. Änderungen gehen dann nur noch über die Reserve.'
        "
      >
        <template #aside>
          <Badge
            :color="bestellt ? 'secondary' : 'warning'"
            :text="bestellt ? 'Bestellt' : 'Noch offen'"
          />
        </template>
        <DatenListe :daten="daten" />
        <div class="mt-4 flex flex-col gap-3.5">
          <Button
            :href="exportLink('sheet/tshirts', { veranstaltungId: tshirts.angebot.veranstaltungId })"
            class="flex items-center"
            full
          >
            <ArrowDownTrayIcon class="size-5" />
            <span>Bestellliste herunterladen</span>
          </Button>
          <template v-if="bearbeitbar">
            <Button
              color="outline"
              class="flex items-center"
              full
              @click="emit('fenster', { art: 'bestellung' })"
            >
              <component
                :is="bestellt ? PlusIcon : CheckIcon"
                class="size-5"
              />
              <span>{{ bestellt ? 'Nachbestellung eintragen' : 'Bestellte Menge eintragen' }}</span>
            </Button>
            <Button
              color="outline"
              class="flex items-center"
              full
              @click="emit('fenster', { art: 'druckerei' })"
            >
              <PencilSquareIcon class="size-5" />
              <span>Druckerei und Lieferung</span>
            </Button>
          </template>
        </div>
      </Card>
      <Card
        v-if="ohneGroesse > 0"
        title="Zu klären"
      >
        <div class="flex gap-3">
          <ExclamationTriangleIcon
            class="size-5 shrink-0 text-red-900 dark:text-red-400"
            aria-hidden="true"
          />
          <p class="mb-0">
            <strong class="font-semibold"
              >{{ ohneGroesse === 1 ? '1 Person hat' : `${ohneGroesse} Personen haben` }} ein T-Shirt bestellt, aber keine
              Größe angegeben.</strong
            >
            {{ ohneGroesse === 1 ? 'Sie fehlt' : 'Sie fehlen' }} in der Tabelle.
          </p>
        </div>
        <Button
          v-if="bearbeitbar && !bestellt"
          color="secondary"
          class="mt-4 flex items-center"
          full
          :disabled="fragt"
          @click="nachfragen()"
        >
          <EnvelopeIcon class="size-5" />
          <span>Größe nachfragen</span>
        </Button>
      </Card>
    </div>
  </div>
</template>
