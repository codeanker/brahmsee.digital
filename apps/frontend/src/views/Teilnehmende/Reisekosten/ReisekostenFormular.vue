<script setup lang="ts">
import type { ReisekostenArt } from '@codeanker/api'
import { formatCent, formatDate } from '@codeanker/helpers'
import { ValidateForm } from '@codeanker/validation'
import { PaperAirplaneIcon, PlusIcon } from '@heroicons/vue/24/outline'
import { computed, ref } from 'vue'

import { apiClient } from '@/api'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import DatenListe from '@/components/UIComponents/DatenListe.vue'
import SchrittFuss from '@/components/UIComponents/SchrittFuss.vue'
import SchrittKopf from '@/components/UIComponents/SchrittKopf.vue'
import { useBildschirm } from '@/composables/useBildschirm'
import { useSpeichern } from '@/composables/useSpeichern'
import { mehrzahl } from '@/helpers/mehrzahl'
import { alsTag, mittags } from '@/helpers/rollenzeitraum'
import KontoAngabe from '../KontoAngabe.vue'
import FahrtAuto from './FahrtAuto.vue'
import FahrtenBahn from './FahrtenBahn.vue'
import {
  alsAutoEingabe,
  alsBelegEingabe,
  erstattungJeFahrt,
  fahrtZumTermin,
  gespeicherteAutofahrten,
  gespeicherteBelegfahrten,
  kilometer,
  neueAutofahrt,
  rechenweg,
  richtungen,
  satzFuer,
  vorgeseheneFahrten,
  type Abrechnung,
  type Autofahrt,
  type Belegfahrt,
  type Formular,
} from './formular'

/** Eine Abrechnung ausfüllen. Auf dem Smartphone kommt vor dem Einreichen eine Übersicht. */
const { formular, abrechnung, arten } = defineProps<{ formular: Formular; abrechnung?: Abrechnung; arten: ReisekostenArt[] }>()
const emit = defineEmits<{ eingereicht: [] }>()

const art = ref<ReisekostenArt>(abrechnung?.art ?? arten[0] ?? 'AUTO')
const auto = ref<Autofahrt[]>(
  abrechnung?.art === 'AUTO' && abrechnung.fahrten.length > 0 ? gespeicherteAutofahrten(abrechnung) : vorgeseheneFahrten(formular.vorlage)
)
const bahn = ref<Belegfahrt[]>(abrechnung?.art === 'BAHN' ? gespeicherteBelegfahrten(abrechnung) : [])
const mitAuto = computed(() => art.value === 'AUTO')

const zeilen = computed(() => rechenweg(auto.value, formular))
const betrag = computed(() =>
  (mitAuto.value ? zeilen.value : bahn.value).reduce((n, { betrag }) => n + (betrag ?? 0), 0)
)
const gesamtKm = computed(() => zeilen.value.reduce((n, { km }) => n + km, 0))
const strecke = (km: number | null) => (km === null ? 'Kilometer fehlen' : `${km} km`)

const angaben = computed(() => {
  if (!mitAuto.value) {
    return [
      { name: 'Belege', wert: String(bahn.value.filter(({ beleg }) => beleg).length) },
      { name: 'Erstattung', wert: 'Laut Beleg' },
    ]
  }
  const [erste] = auto.value
  const fahrten =
    auto.value.length === 1 && erste
      ? [
          { name: erste.zurueck ? 'Hinfahrt' : 'Fahrt', wert: strecke(kilometer(erste)) },
          ...(erste.zurueck ? [{ name: 'Rückfahrt', wert: strecke(kilometer(erste)) }] : []),
        ]
      : auto.value.map((fahrt, i) => {
          const km = kilometer(fahrt)
          return { name: `${i + 1}. Fahrt`, wert: strecke(km && km * Math.max(1, richtungen(fahrt))) }
        })
  return [
    ...fahrten,
    ...(formular.material
      ? [{ name: 'Satz', wert: `${formatCent(satzFuer(formular.saetze, erste?.hinAm)?.materialJeKm ?? 0)} je km` }]
      : zeilen.value.map(({ km, satz, betrag }) => ({ name: `${km}\u00A0km ×\u00A0${formatCent(satz)}`, wert: formatCent(betrag) }))),
  ]
})
const kurz = computed(() => {
  if (!mitAuto.value) return mehrzahl(bahn.value.length, 'Beleg', 'Belege')
  const [zeile] = zeilen.value
  if (zeilen.value.length === 1 && zeile) return `${zeile.km} km × ${formatCent(zeile.satz)}`
  return `${gesamtKm.value} km${auto.value.length === 1 && auto.value[0]?.zurueck ? ' hin und zurück' : ''}`
})

/** Zum Prüfen vor dem Einreichen: jede Richtung in einer eigenen Zeile */
const uebersicht = computed(() => {
  if (!mitAuto.value) {
    return bahn.value.map(({ schluessel, von, nach, tag, zweck, betrag }) => ({
      schluessel,
      name: `${von || '?'} nach ${nach || '?'}`,
      text: [tag && formatDate(tag), zweck].filter(Boolean).join(', '),
      betrag: betrag ?? 0,
    }))
  }
  return auto.value.flatMap((fahrt) => {
    const [von, nach] = [fahrt.orte[0], fahrt.orte.at(-1)].map((halt) => halt?.ort || halt?.text || '?')
    const [hin, rueck] = erstattungJeFahrt(fahrt, formular)
    return [
      {
        schluessel: `${fahrt.schluessel}-hin`,
        name: `${von} nach ${nach}`,
        text: [fahrt.hinAm && formatDate(fahrt.hinAm), fahrt.hinZweck].filter(Boolean).join(', '),
        betrag: hin,
      },
      ...(fahrt.zurueck
        ? [
            {
              schluessel: `${fahrt.schluessel}-rueck`,
              name: `${nach} nach ${von}`,
              text: [fahrt.rueckAm && formatDate(fahrt.rueckAm), 'Rückfahrt'].filter(Boolean).join(', '),
              betrag: rueck,
            },
          ]
        : []),
    ]
  })
})

const inZukunft = computed(() => {
  const heute = alsTag(new Date())!
  const tage = mitAuto.value
    ? auto.value.flatMap(({ hinAm, zurueck, rueckAm }) => [hinAm, zurueck ? rueckAm : undefined])
    : bahn.value.map(({ tag }) => tag)
  return tage.some((tag) => tag && alsTag(tag)! > heute)
})
/** Was gerade noch gegen das Einreichen spricht. Lücken in den Feldern meldet das Formular selbst. */
const sperre = computed(() => {
  if (formular.abgelaufen && abrechnung?.stand !== 'ZURUECKGEGEBEN') {
    return `Einreichen konntest du bis zum ${formatDate(formular.abgabeBis)}. Melde dich bei der Veranstaltungsleitung.`
  }
  if (!mitAuto.value && bahn.value.length === 0) return 'Ohne Beleg kannst du Bahn und Bus nicht einreichen.'
  if (inZukunft.value) return 'Einreichen kannst du, sobald alle Fahrten hinter dir liegen. Als Entwurf speichern geht jetzt schon.'
  if (!formular.konto) return 'Trage zum Einreichen noch ein Konto ein.'
  return undefined
})

const { mutate: speichern, isPending } = useSpeichern(
  (einreichen: boolean) =>
    apiClient.reisekosten.speichern.mutate({
      freigabeId: formular.id,
      id: abrechnung?.id,
      art: art.value,
      fahrten: mitAuto.value ? auto.value.map(alsAutoEingabe) : bahn.value.map(alsBelegEingabe),
      einreichen,
    }),
  {
    laedt: [['reisekosten', 'eigene'], ['finanzen', 'eigene']],
    erfolg: (_, einreichen) => (einreichen ? 'Reisekosten eingereicht' : 'Entwurf gespeichert'),
    fehler: 'Die Reisekosten konnten nicht gespeichert werden.',
    danach: (_, einreichen) => einreichen && emit('eingereicht'),
  }
)
const { mutate: loeschen } = useSpeichern(() => apiClient.reisekosten.entwurfRemove.mutate({ freigabeId: formular.id, id: abrechnung!.id }), {
  laedt: [['reisekosten', 'eigene'], ['finanzen', 'eigene']],
  erfolg: 'Entwurf gelöscht',
  fehler: 'Der Entwurf konnte nicht gelöscht werden.',
})

const { istSmartphone } = useBildschirm()
const pruefen = ref(false)
const bestaetigt = ref(false)
/** Auf dem Smartphone führt der Knopf unten erst zur Übersicht */
function weiter() {
  if (istSmartphone.value && !pruefen.value) pruefen.value = true
  else speichern(true)
}

const offeneTermine = computed(() =>
  formular.vorlage.termine.filter(
    ({ name, datum }) => !auto.value.some(({ hinAm, hinZweck }) => hinZweck === name && mittags(datum)?.getTime() === hinAm?.getTime())
  )
)
function andereRueckfahrt(i: number) {
  const { orte, rueckAm, rueckZweck } = auto.value[i]!
  auto.value.splice(i + 1, 0, neueAutofahrt({ orte: orte.map((ort) => ({ ...ort })).reverse(), hinAm: rueckAm, hinZweck: rueckZweck, zurueck: false }))
}
function weitereFahrt() {
  const { start, ziel } = formular.vorlage
  auto.value.push(neueAutofahrt({ orte: [{ ...start }, { ...ziel }] }))
}
</script>

<template>
  <ValidateForm
    class="grow max-md:flex max-md:flex-col"
    @submit="weiter"
  >
    <SchrittKopf
      v-if="pruefen"
      class="mb-5"
      titel="Stimmt alles?"
      zurueck="Zurück zum Formular"
      @zurueck="pruefen = false"
    />
    <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-detail">
      <div
        class="flex min-w-0 flex-col gap-5"
        :class="{ 'max-md:hidden': pruefen }"
      >
        <slot />
        <fieldset class="karte-breit min-w-0">
          <legend class="sr-only">Womit bist du gefahren?</legend>
          <h2
            class="mb-3.5 text-lg font-semibold max-md:hidden"
            aria-hidden="true"
          >
            Womit bist du gefahren?
          </h2>
          <div class="grid grid-cols-2 gap-2.5">
            <label
              v-for="{ wert, text } in [
                { wert: 'AUTO' as const, text: 'Auto' },
                { wert: 'BAHN' as const, text: 'Bahn, Bus' },
              ]"
              :key="wert"
              class="flex h-[54px] items-center gap-3 rounded-xl border px-4 font-medium has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary-700"
              :class="[
                art === wert
                  ? 'border-primary-700 bg-primary-50 dark:border-primary-600 dark:bg-primary-950'
                  : 'border-slate-300 dark:border-gray-700',
                arten.includes(wert) || art === wert ? 'cursor-pointer' : 'cursor-not-allowed opacity-50',
              ]"
            >
              <input
                v-model="art"
                type="radio"
                name="art"
                class="radio"
                :value="wert"
                :disabled="!arten.includes(wert) && art !== wert"
              />
              {{ text }}
            </label>
          </div>
        </fieldset>

        <template v-if="mitAuto">
          <FahrtAuto
            v-for="(fahrt, i) in auto"
            :key="fahrt.schluessel"
            v-model="auto[i]"
            :formular="formular"
            :nummer="auto.length > 1 ? i + 1 : undefined"
            @entfernen="auto.splice(i, 1)"
            @andere-rueckfahrt="andereRueckfahrt(i)"
          />
          <div
            v-if="offeneTermine.length > 0 || formular.weitereFahrten"
            class="flex flex-wrap gap-2"
          >
            <Button
              v-for="termin in offeneTermine"
              :key="termin.name"
              color="outline"
              class="flex items-center"
              @click="auto.push(fahrtZumTermin(formular.vorlage, termin))"
            >
              <PlusIcon class="size-5" />
              <span>{{ termin.name }} am {{ formatDate(termin.datum) }}</span>
            </Button>
            <Button
              v-if="formular.weitereFahrten"
              color="outline"
              class="flex items-center"
              @click="weitereFahrt"
            >
              <PlusIcon class="size-5" />
              <span>Weitere Fahrt</span>
            </Button>
          </div>
        </template>
        <FahrtenBahn
          v-else
          v-model="bahn"
          :formular="formular"
        />
      </div>

      <div class="flex min-w-0 flex-col gap-4 max-md:hidden">
        <Card title="Du bekommst zurück">
          <p class="mb-3.5 text-[34px] font-bold leading-10 tracking-tight">{{ formatCent(betrag) }}</p>
          <DatenListe :daten="angaben" />
          <KontoAngabe
            class="mt-3.5"
            titel="Auszahlung auf"
            :konto="formular.konto"
            :person="formular.person"
          />
          <Button
            type="submit"
            class="mt-3.5 flex items-center"
            gross
            full
            :disabled="isPending || sperre !== undefined"
          >
            <PaperAirplaneIcon class="size-5" />
            <span>Einreichen</span>
          </Button>
          <Button
            color="outline"
            class="mt-3 flex"
            full
            :disabled="isPending"
            @click="speichern(false)"
            >Entwurf speichern</Button
          >
        </Card>
        <p
          v-if="sperre ?? formular.abgabeBis"
          class="mb-0 text-slate-600 dark:text-gray-400"
        >
          {{ sperre ?? `Einreichen kannst du bis zum ${formatDate(formular.abgabeBis)}.` }}
        </p>
      </div>

      <!-- Letzter Schritt auf dem Smartphone -->
      <div
        v-if="pruefen"
        class="md:hidden"
      >
        <ul class="mb-6 border-t border-gray-200 dark:border-gray-700">
          <li
            v-for="{ schluessel, name, text, betrag: teil } in uebersicht"
            :key="schluessel"
            class="flex items-start justify-between gap-3 border-b border-gray-200 py-3.5 dark:border-gray-700"
          >
            <span class="min-w-0">
              <span class="block font-medium">{{ name }}</span>
              <span class="block text-sm text-slate-600 dark:text-gray-400">{{ text }}</span>
            </span>
            <span class="whitespace-nowrap font-semibold">{{ formatCent(teil) }}</span>
          </li>
          <li class="flex justify-between gap-3 border-t border-slate-300 py-3.5 font-semibold dark:border-gray-600">
            <span>Zusammen</span>
            <span>{{ formatCent(betrag) }}</span>
          </li>
        </ul>
        <KontoAngabe
          titel="Geld zurück an"
          :konto="formular.konto"
          :person="formular.person"
        />
        <label class="mt-5 flex items-start gap-3">
          <input
            v-model="bestaetigt"
            type="checkbox"
            class="checkbox mt-0.5 shrink-0"
          />
          Die Fahrten haben so stattgefunden. Ich habe sie sonst nirgends abgerechnet.
        </label>
        <p class="mb-5 mt-4 text-slate-600 dark:text-gray-400">
          {{ sperre ?? 'Du bekommst eine E-Mail, sobald die Abrechnung freigegeben ist.' }}
        </p>
      </div>
    </div>

    <ConfirmDialog
      v-if="abrechnung?.stand === 'ENTWURF' && !pruefen"
      title="Entwurf löschen?"
      description="Deine Eingaben sind danach weg. Belege liegen wieder bei deinen gesammelten Belegen."
      action="Löschen"
      @confirm="loeschen()"
    >
      <button
        type="button"
        class="my-5 self-start font-medium text-red-700 underline dark:text-red-400"
      >
        Entwurf löschen
      </button>
    </ConfirmDialog>

    <SchrittFuss :class="{ '!mt-5': !pruefen }">
      <template v-if="!pruefen">
        <p class="mb-0 flex items-center justify-between gap-3">
          <span class="text-slate-600 dark:text-gray-400">{{ kurz }}</span>
          <span class="text-xl font-bold">{{ formatCent(betrag) }}</span>
        </p>
        <Button
          type="submit"
          gross
          full
          >Weiter</Button
        >
      </template>
      <Button
        v-else
        type="submit"
        class="flex items-center"
        gross
        full
        :disabled="isPending || !bestaetigt || sperre !== undefined"
      >
        <PaperAirplaneIcon class="size-5" />
        <span>Einreichen</span>
      </Button>
      <Button
        color="outline"
        full
        :disabled="isPending"
        @click="speichern(false)"
        >Entwurf speichern</Button
      >
    </SchrittFuss>
  </ValidateForm>
</template>
