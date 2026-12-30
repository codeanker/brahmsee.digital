<script setup lang="ts">
import { erstattung, rechneFahrt } from '@codeanker/api'
import { dayjs, formatCent, formatDate } from '@codeanker/helpers'
import { ValidateForm } from '@codeanker/validation'
import { PlusIcon, TrashIcon } from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'

import { apiClient } from '@/api'
import BasicDatepicker from '@/components/BasicInputs/BasicDatepicker.vue'
import BasicInputNumber from '@/components/BasicInputs/BasicInputNumber.vue'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import BasicSwitch from '@/components/BasicInputs/BasicSwitch.vue'
import GeldFeld from '@/components/BasicInputs/GeldFeld.vue'
import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import Hinweis from '@/components/UIComponents/Hinweis.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import SaveBar from '@/components/UIComponents/SaveBar.vue'
import { useFormDraft } from '@/composables/useFormDraft'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { useSpeichern } from '@/composables/useSpeichern'
import { alsTag } from '@/helpers/rollenzeitraum'
import SummenListe from './SummenListe.vue'

const { setTitle } = useRouteTitle()
setTitle('Sätze für Reisekosten')

const { data: saetze } = useQuery({
  queryKey: ['finanzen', 'saetze'],
  queryFn: () => apiClient.reisekosten.saetze.query(),
  meta: { seite: true },
})
const bearbeitbar = computed(() => saetze.value?.bearbeitbar ?? false)

const NEU = 'neu'
const gewaehlt = ref<string>()
const fassungen = computed(() => saetze.value?.fassungen ?? [])
const fassung = computed(() => {
  if (gewaehlt.value === NEU) return fassungen.value[0]
  return fassungen.value.find(({ id }) => id === gewaehlt.value) ?? fassungen.value.find(({ gueltig }) => gueltig) ?? fassungen.value[0]
})
const tagText = (datum: Date) => dayjs(datum).format('YYYY-MM-DD')

/** Beim Bearbeiten trägt jede Stufe nur ihr Ende, der Anfang ergibt sich */
const { form, dirty, reset } = useFormDraft(
  computed(() => fassung.value && { fassung: fassung.value, neu: gewaehlt.value === NEU }),
  ({ fassung, neu }) => ({
    id: neu ? undefined : fassung.id,
    // Eine neue Fassung beginnt meist mit dem nächsten Jahr
    gueltigAb: neu ? `${Math.max(dayjs().year(), dayjs(fassung.gueltigAb).year()) + 1}-01-01` : tagText(fassung.gueltigAb),
    stufen: fassung.stufen.filter(({ bis }) => bis !== null).map(({ bis, betrag }) => ({ bis, betrag: betrag as number | null })),
    letzte: (fassung.stufen.find(({ bis }) => bis === null)?.betrag ?? 0) as number | null,
    jeHinUndRueck: fassung.jeHinUndRueck ? 'zusammen' : 'einzeln',
    festerBetrag: fassung.festerBetrag ? 'fest' : 'km',
    materialJeKm: fassung.materialJeKm as number | null,
    strecke: fassung.strecke,
    abweichungErlaubt: fassung.abweichungErlaubt,
    startVorschlagen: fassung.startVorschlagen,
    belegPflicht: fassung.belegPflicht ? 'ja' : 'nein',
    frist: fassung.frist,
    mitfahrendeAbfragen: fassung.mitfahrendeAbfragen,
  })
)
const gueltigAb = computed({
  get: () => form.value && new Date(`${form.value.gueltigAb}T12:00`),
  set: (neu: Date | undefined) => {
    if (form.value && neu) form.value.gueltigAb = tagText(neu)
  },
})
const stufen = computed(() =>
  form.value
    ? [
        ...form.value.stufen.map(({ bis, betrag }) => ({ bis: bis ?? 0, betrag: betrag ?? 0 })),
        { bis: null, betrag: form.value.letzte ?? 0 },
      ]
    : []
)
const von = (i: number) => (i === 0 ? 0 : (form.value?.stufen[i - 1]?.bis ?? 0) + 1)
const neueStufe = () => form.value?.stufen.push({ bis: (form.value.stufen.at(-1)?.bis ?? 0) + 100, betrag: form.value.letzte })
/** Fällt die letzte Stufe weg, gilt die davor ohne Ende */
function letzteLoeschen() {
  const davor = form.value?.stufen.pop()
  if (form.value && davor) form.value.letzte = davor.betrag
}

const satz = computed(() => ({
  stufen: stufen.value,
  jeHinUndRueck: form.value?.jeHinUndRueck === 'zusammen',
  festerBetrag: form.value?.festerBetrag === 'fest',
  materialJeKm: form.value?.materialJeKm ?? 0,
}))
const rechne = (km: number, material = false) =>
  formatCent(erstattung(rechneFahrt({ km: km / 2, richtungen: 2 }, satz.value, material)))
const beispiele = computed(() => [80, 160, 340].map((km) => ({ name: `${km} km`, wert: rechne(km) })))

const { mutate: speichern, isPending } = useSpeichern(
  () => {
    const { id, letzte: _letzte, stufen: _stufen, gueltigAb, belegPflicht, ...daten } = form.value!
    return apiClient.reisekosten.satzSpeichern.mutate({
      id,
      daten: { ...daten, ...satz.value, gueltigAb: alsTag(new Date(`${gueltigAb}T12:00`))!, belegPflicht: belegPflicht === 'ja' },
    })
  },
  {
    laedt: [['finanzen']],
    erfolg: 'Sätze gespeichert',
    fehler: 'Die Sätze konnten nicht gespeichert werden.',
    danach: ({ id }) => {
      gewaehlt.value = id
      reset()
    },
  }
)
function waehle(id: string) {
  if (dirty.value && !window.confirm('Deine Änderungen sind noch nicht gespeichert. Trotzdem wechseln?')) return
  gewaehlt.value = id
  reset()
}
function verwerfen() {
  if (gewaehlt.value === NEU) gewaehlt.value = undefined
  reset()
}
const zeitraum = (i: number) => {
  const naechste = fassungen.value[i - 1]
  return naechste && !fassungen.value[i]!.gueltig
    ? `Bis ${formatDate(dayjs(naechste.gueltigAb).subtract(1, 'day').toDate())}`
    : `Ab ${formatDate(fassungen.value[i]!.gueltigAb)}`
}
const standVon = ({ gueltig, gueltigAb }: (typeof fassungen.value)[number]) => {
  if (gueltig) return { text: 'Gültig', color: 'secondary' as const }
  return gueltigAb > new Date() ? { text: 'Kommt noch', color: 'warning' as const } : { text: 'Abgelaufen', color: 'muted' as const }
}
</script>

<template>
  <div>
    <PageHeader
      title="Sätze für Reisekosten"
      description="Vorgegeben für alle Veranstaltungen. Ändern darf sie nur, wer das Recht dazu hat."
    />
    <Loading v-if="!saetze || !form || !fassung" />
    <ValidateForm
      v-else
      @submit="speichern()"
    >
      <Hinweis
        v-if="fassung.beispiel"
        art="warnung"
        class="mb-5"
      >
        Diese Sätze sind Beispielwerte. Vergleiche sie mit der Reisekostenordnung und speichere sie, dann verschwindet der Hinweis.
        <Button
          v-if="bearbeitbar && !dirty"
          type="submit"
          color="outline"
          klein
          class="mt-2.5 block"
          :disabled="isPending"
          >Werte stimmen, übernehmen</Button
        >
      </Hinweis>
      <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-detail">
        <fieldset
          class="flex min-w-0 flex-col gap-5"
          :disabled="!bearbeitbar"
        >
          <Card
            v-if="gewaehlt === NEU || !fassung.gueltig"
            title="Gilt ab"
          >
            <div class="max-w-[180px]">
              <BasicDatepicker
                v-model="gueltigAb"
                name="Gilt ab"
                text-input
                required
                :enable-time-picker="false"
              />
            </div>
          </Card>
          <Card
            title="Kilometerpauschale als Staffel"
            description="Gilt für alle Freigaben ohne Materialtransport."
          >
            <div
              class="mb-1.5 grid grid-cols-[1fr_1fr_1fr_38px] gap-2 font-medium sm:gap-4"
              aria-hidden="true"
            >
              <span>Von</span><span>Bis</span><span>{{ form.festerBetrag === 'fest' ? 'Fester Betrag' : 'Betrag je km' }}</span>
            </div>
            <div class="mb-4 flex flex-col gap-3.5 [&_label]:sr-only">
              <div
                v-for="(stufe, i) in form.stufen"
                :key="i"
                class="grid grid-cols-[1fr_1fr_1fr_38px] items-center gap-2 sm:gap-4"
              >
                <span class="rounded-lg bg-slate-100 px-3 py-2.5 dark:bg-slate-800">{{ von(i) }} km</span>
                <BasicInputNumber
                  v-model="stufe.bis as number"
                  :label="`Ende der ${i + 1}. Stufe`"
                  suffix=" km"
                  :min="von(i) + 1"
                  required
                />
                <GeldFeld
                  v-model="stufe.betrag"
                  :label="`Betrag der ${i + 1}. Stufe`"
                  required
                />
                <button
                  v-if="bearbeitbar"
                  type="button"
                  class="rounded-lg border border-slate-300 p-2 hover:text-red-700 dark:border-gray-600"
                  :aria-label="`${i + 1}. Stufe löschen`"
                  @click="form.stufen.splice(i, 1)"
                >
                  <TrashIcon class="size-5" />
                </button>
              </div>
              <div class="grid grid-cols-[1fr_1fr_1fr_38px] items-center gap-2 sm:gap-4">
                <span class="rounded-lg bg-slate-100 px-3 py-2.5 dark:bg-slate-800">{{ von(form.stufen.length) }} km</span>
                <span class="rounded-lg bg-slate-100 px-3 py-2.5 text-slate-600 dark:bg-slate-800 dark:text-gray-400">ohne Ende</span>
                <GeldFeld
                  v-model="form.letzte"
                  label="Betrag der letzten Stufe"
                  required
                />
                <button
                  v-if="bearbeitbar && form.stufen.length > 0"
                  type="button"
                  class="rounded-lg border border-slate-300 p-2 hover:text-red-700 dark:border-gray-600"
                  aria-label="Letzte Stufe löschen"
                  @click="letzteLoeschen"
                >
                  <TrashIcon class="size-5" />
                </button>
              </div>
            </div>
            <Button
              v-if="bearbeitbar"
              color="outline"
              class="mb-4 flex items-center"
              :disabled="form.stufen.length >= 19"
              @click="neueStufe"
            >
              <PlusIcon class="size-5" />
              <span>Stufe hinzufügen</span>
            </Button>
            <div class="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <BasicSelect
                v-model="form.jeHinUndRueck"
                label="Stufen gelten"
                :disabled="!bearbeitbar"
                :options="[
                  { value: 'zusammen', label: 'Je Hin- und Rückfahrt zusammen' },
                  { value: 'einzeln', label: 'Je einzelne Strecke' },
                ]"
              />
              <BasicSelect
                v-model="form.festerBetrag"
                label="Betrag"
                :disabled="!bearbeitbar"
                :options="[
                  { value: 'km', label: 'Je Kilometer' },
                  { value: 'fest', label: 'Fester Betrag je Stufe' },
                ]"
              />
            </div>
          </Card>
          <Card title="Materialtransport">
            <div class="max-w-[180px]">
              <GeldFeld
                v-model="form.materialJeKm"
                label="Betrag je km"
                required
              />
            </div>
            <p class="mb-0 mt-2.5 text-slate-600 dark:text-gray-400">
              Gilt nur für Personen, die die Leitung der Veranstaltung dafür freigibt.
            </p>
          </Card>
          <Card
            title="Strecke beim Auto"
            description="Die Kilometer kommen aus der Kartenschnittstelle."
          >
            <div class="flex flex-col gap-5">
              <BasicSelect
                v-model="form.strecke"
                label="Berechnet wird"
                :disabled="!bearbeitbar"
                :options="[
                  { value: 'SCHNELLSTE', label: 'Schnellste Strecke' },
                  { value: 'KUERZESTE', label: 'Kürzeste Strecke' },
                ]"
              />
              <div>
                <BasicSwitch
                  v-model="form.abweichungErlaubt"
                  label="Abweichung mit Begründung erlauben"
                  :disabled="!bearbeitbar"
                />
                <p class="mb-0 ml-[58px] text-slate-600 dark:text-gray-400">
                  Zum Beispiel bei einer Sperrung oder einem Umweg zum Lager. Die Änderung ist bei der Prüfung markiert.
                </p>
              </div>
              <BasicSwitch
                v-model="form.startVorschlagen"
                label="Startadresse aus dem Profil vorschlagen"
                :disabled="!bearbeitbar"
              />
            </div>
          </Card>
          <Card title="Weitere Angaben">
            <div class="flex flex-col gap-5">
              <BasicSelect
                v-model="form.belegPflicht"
                label="Bahn und Bus"
                :disabled="!bearbeitbar"
                :options="[
                  { value: 'ja', label: 'Preis laut Beleg, Beleg ist Pflicht' },
                  { value: 'nein', label: 'Preis laut Angabe, Beleg freiwillig' },
                ]"
              />
              <BasicSelect
                v-model="form.frist"
                label="Abgeben bis"
                :disabled="!bearbeitbar"
                :options="[
                  { value: 'FOLGEMONAT', label: 'Zum 15. des Folgemonats' },
                  { value: 'VIER_WOCHEN', label: 'Vier Wochen nach dem Ende' },
                  { value: 'KEINE', label: 'Ohne Frist' },
                ]"
              />
              <div>
                <BasicSwitch
                  v-model="form.mitfahrendeAbfragen"
                  label="Mitfahrende abfragen"
                  :disabled="!bearbeitbar"
                />
                <p class="mb-0 ml-[58px] text-slate-600 dark:text-gray-400">Verhindert, dass eine Fahrt zweimal abgerechnet wird.</p>
              </div>
            </div>
          </Card>
        </fieldset>

        <div class="flex min-w-0 flex-col gap-5">
          <Card
            title="Rechenbeispiele"
            description="Hin und zurück zusammen, mit den Werten links."
          >
            <SummenListe :zeilen="beispiele" />
            <p class="mb-0 mt-2 flex justify-between gap-3 rounded-lg bg-primary-50 px-3.5 py-3 dark:bg-primary-950">
              <span>160 km mit Material</span>
              <strong class="font-semibold">{{ rechne(160, true) }}</strong>
            </p>
          </Card>
          <Card title="Fassungen">
            <ul class="mb-4 list-none pl-0">
              <li
                v-for="(eintrag, i) in fassungen"
                :key="eintrag.id"
                class="flex items-center justify-between gap-3 border-t border-gray-200 py-2.5 dark:border-gray-700"
              >
                <button
                  type="button"
                  class="min-w-0 text-left"
                  :aria-current="gewaehlt !== NEU && fassung.id === eintrag.id ? 'true' : undefined"
                  @click="waehle(eintrag.id)"
                >
                  <span
                    class="block font-medium"
                    :class="{ 'text-primary-700 underline dark:text-primary-400': gewaehlt === NEU || fassung.id !== eintrag.id }"
                    >{{ zeitraum(i) }}</span
                  >
                  <span class="block text-sm text-slate-600 dark:text-gray-400">{{
                    eintrag.beispiel ? 'Beispielwerte' : eintrag.geaendertVon ? `Geändert von ${eintrag.geaendertVon}` : 'Vorgabe'
                  }}</span>
                </button>
                <Badge v-bind="standVon(eintrag)" />
              </li>
            </ul>
            <Button
              v-if="bearbeitbar"
              color="outline"
              class="flex items-center"
              full
              :disabled="gewaehlt === NEU"
              @click="waehle(NEU)"
            >
              <PlusIcon class="size-5" />
              <span>Neue Fassung anlegen</span>
            </Button>
            <p class="mb-0 mt-4 text-slate-600 dark:text-gray-400">
              Eingereichte Abrechnungen behalten den Satz, der bei der Fahrt galt.
            </p>
          </Card>
        </div>
      </div>
      <SaveBar
        :dirty="dirty || gewaehlt === NEU"
        :saving="isPending"
        @discard="verwerfen"
      />
    </ValidateForm>
  </div>
</template>
