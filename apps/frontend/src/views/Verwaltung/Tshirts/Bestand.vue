<script setup lang="ts">
import { rechneBestand, summe } from '@codeanker/api'
import { formatCent, formatDate } from '@codeanker/helpers'
import { PencilSquareIcon, PlusIcon } from '@heroicons/vue/24/outline'
import { computed } from 'vue'

import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import Kennzahlen from '@/components/UIComponents/Kennzahlen.vue'
import MengenTabelle from '@/components/UIComponents/MengenTabelle.vue'
import { nachAlter, spalte, type Fenster, type Buchung, type Tshirts } from './useTshirts'

const props = defineProps<{ tshirts: Tshirts; bearbeitbar: boolean }>()
const emit = defineEmits<{ fenster: [Fenster] }>()

const bestand = computed(() => rechneBestand(props.tshirts.groessen, props.tshirts.gruppen, props.tshirts.buchungen))
const spalten = [
  { feld: 'bestellt', name: 'Bestellt' },
  { feld: 'ausgegeben', name: 'Ausgegeben' },
  { feld: 'verkauft', name: 'Verkauft' },
  { feld: 'da', name: 'Noch da' },
  { feld: 'vorbestellt', name: 'Davon vorbestellt' },
  { feld: 'frei', name: 'Frei zum Verkauf' },
] as const
const zusammen = (feld: (typeof spalten)[number]['feld']) => spalte(bestand.value, feld)

const je = (art: Buchung['art']) => props.tshirts.buchungen.filter((buchung) => buchung.art === art)
const bestellungen = computed(() => je('BESTELLUNG'))
const verkaeufe = computed(() => je('VERKAUF'))
const eingenommen = computed(() => verkaeufe.value.reduce((n, { betrag }) => n + (betrag ?? 0), 0))
const eigene = computed(() => verkaeufe.value.length + je('ZAEHLUNG').length)
const wann = ({ datum, geliefertAm }: Buchung) =>
  geliefertAm ? `bestellt ${formatDate(datum)}, geliefert ${formatDate(geliefertAm)}` : `bestellt ${formatDate(datum)}`
</script>

<template>
  <Kennzahlen
    :zahlen="[
      { text: 'bestellt', wert: zusammen('bestellt') },
      { text: 'an Gliederungen ausgegeben', wert: zusammen('ausgegeben') },
      { text: 'frei verkauft', wert: zusammen('verkauft') },
      { text: 'noch da', wert: zusammen('da'), farbe: 'gut' },
    ]"
  />
  <div class="grid items-start gap-5 xl:grid-cols-seitenspalte">
    <MengenTabelle label="Bestand je Größe">
      <thead>
        <tr>
          <th scope="col">Größe</th>
          <th
            v-for="{ feld, name } in spalten"
            :key="feld"
            scope="col"
            class="text-right"
            :class="{ 'w-28': feld === 'vorbestellt' || feld === 'frei' }"
          >
            {{ name }}
          </th>
        </tr>
      </thead>
      <tbody
        v-for="abschnitt in nachAlter(bestand)"
        :key="abschnitt.name"
      >
        <tr class="gruppe">
          <th
            scope="rowgroup"
            colspan="7"
          >
            {{ abschnitt.name }}
          </th>
        </tr>
        <tr
          v-for="(zeile, i) in abschnitt.zeilen"
          :key="zeile.groesse.id"
          class="[&>*]:!py-2"
          :class="{ hinterlegt: i % 2 === 1 }"
        >
          <th
            scope="row"
            class="!font-medium"
          >
            {{ zeile.groesse.name }}
          </th>
          <td
            v-for="feld in ['bestellt', 'ausgegeben', 'verkauft'] as const"
            :key="feld"
            class="text-right"
            :class="{ 'text-slate-500 dark:text-gray-400': zeile[feld] === 0 }"
          >
            {{ zeile[feld] }}
          </td>
          <td
            class="text-right text-[16px] font-semibold"
            :class="{ 'text-red-700 dark:text-red-400': zeile.da < 0 }"
          >
            {{ zeile.da }}
          </td>
          <td
            class="text-right"
            :class="{ 'text-slate-500 dark:text-gray-400': zeile.vorbestellt === 0 }"
          >
            {{ zeile.vorbestellt }}
          </td>
          <td class="text-right font-medium text-primary-700 dark:text-primary-400">
            <Badge
              v-if="zeile.frei < 2"
              :color="zeile.frei === 0 ? 'muted' : 'warning'"
              :text="zeile.frei === 0 ? 'keine frei' : 'noch 1'"
            />
            <template v-else>{{ zeile.frei }}</template>
          </td>
        </tr>
      </tbody>
      <tfoot>
        <tr class="summe hinterlegt">
          <th scope="row">Zusammen</th>
          <td
            v-for="{ feld } in spalten"
            :key="feld"
            class="text-right"
          >
            {{ zusammen(feld) }}
          </td>
        </tr>
      </tfoot>
    </MengenTabelle>

    <div class="flex min-w-0 flex-col gap-5">
      <Card title="Bestellungen">
        <p v-if="bestellungen.length === 0">Noch ist keine Bestellung eingetragen.</p>
        <ul
          v-else
          class="mb-4 list-none pl-0"
        >
          <li
            v-for="buchung in bestellungen"
            :key="buchung.id"
            class="flex items-start justify-between gap-3 border-t border-gray-200 py-2.5 dark:border-gray-700"
          >
            <span class="min-w-0">
              {{ buchung.druckerei ?? 'Ohne Druckerei' }}
              <span class="block text-sm text-slate-600 dark:text-gray-400">{{ wann(buchung) }}</span>
            </span>
            <span class="flex shrink-0 items-center gap-2 font-semibold">
              {{ summe(buchung.mengen) }} Stück
              <button
                v-if="bearbeitbar"
                type="button"
                class="text-gray-500 hover:text-primary-700 dark:text-gray-400"
                :aria-label="`Bestellung vom ${formatDate(buchung.datum)} bearbeiten`"
                title="Bearbeiten"
                @click="emit('fenster', { art: 'bestellung', buchung })"
              >
                <PencilSquareIcon class="size-5" />
              </button>
            </span>
          </li>
        </ul>
        <Button
          v-if="bearbeitbar"
          color="secondary"
          class="flex items-center"
          full
          @click="emit('fenster', { art: 'bestellung' })"
        >
          <PlusIcon class="size-5" />
          <span>{{ bestellungen.length === 0 ? 'Bestellung eintragen' : 'Nachbestellung eintragen' }}</span>
        </Button>
      </Card>
      <Card title="Freier Verkauf">
        <dl class="mb-4 [&>div]:flex [&>div]:justify-between [&>div]:gap-3 [&>div]:border-t [&>div]:border-gray-200 [&>div]:py-2.5 dark:[&>div]:border-gray-700">
          <div>
            <dt>
              Verkauft
              <span class="block text-sm text-slate-600 dark:text-gray-400"
                >Infostand, {{ formatCent(tshirts.angebot.preisVorOrt) }} je Stück</span
              >
            </dt>
            <dd class="mb-0 shrink-0 font-semibold">{{ zusammen('verkauft') }} Stück</dd>
          </div>
          <div>
            <dt>
              Eingenommen
              <span class="block text-sm text-slate-600 dark:text-gray-400">steht im Kassenbuch der Finanzen</span>
            </dt>
            <dd class="mb-0 shrink-0 font-semibold">{{ formatCent(eingenommen) }}</dd>
          </div>
        </dl>
        <div class="flex flex-col gap-3">
          <Button
            v-if="bearbeitbar"
            color="secondary"
            class="flex items-center"
            full
            @click="emit('fenster', { art: 'verkauf' })"
          >
            <PlusIcon class="size-5" />
            <span>Verkauf eintragen</span>
          </Button>
          <Button
            v-if="eigene > 0"
            color="outline"
            full
            @click="emit('fenster', { art: 'buchungen' })"
            >Buchungen ansehen</Button
          >
        </div>
      </Card>
    </div>
  </div>
</template>
