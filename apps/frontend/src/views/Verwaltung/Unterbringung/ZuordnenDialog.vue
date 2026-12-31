<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import BasicSwitch from '@/components/BasicInputs/BasicSwitch.vue'
import ZahlFeld from '@/components/BasicInputs/ZahlFeld.vue'
import FormDialog from '@/components/UIComponents/FormDialog.vue'
import Hinweis from '@/components/UIComponents/Hinweis.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import { aufzaehlung } from '@/helpers/aufzaehlung'
import { mehrzahl } from '@/helpers/mehrzahl'
import {
  addiere,
  arten,
  aufteilen,
  niemand,
  personen,
  vorschlag,
  zahlenText,
  type Gruppe,
  type Plan,
  type Zahlen,
} from './rechnen'

const { plan, veranstaltungId, gruppen, unterkunftId, ersetzen } = defineProps<{
  plan: Plan
  veranstaltungId: string
  /** `offen` sind die Personen, die hier einen Platz bekommen sollen */
  gruppen: (Gruppe & { offen: Zahlen })[]
  unterkunftId: string
  /** Die Gruppen verlassen dafür ihre bisherigen Räume */
  ersetzen: boolean
}>()
const emit = defineEmits<{ close: []; fertig: [] }>()

const gesamt = computed(() => addiere(gruppen.map(({ offen }) => offen)))
const titel = computed(() => `${aufzaehlung(gruppen.map(({ name }) => name))} unterbringen`)
const namen = new Map(plan.gruppen.map(({ id, name }) => [id, name]))

/** Räume mit der Belegung, die bleibt. Wer umzieht, zählt am alten Platz nicht mehr mit. */
const raeumeVon = (id: string) =>
  (plan.unterkuenfte.find((unterkunft) => unterkunft.id === id)?.raeume ?? []).map((raum) => {
    const belegungen = raum.belegungen.filter(
      (b) => personen(b) > 0 && !(ersetzen && gruppen.some((gruppe) => gruppe.id === b.unterveranstaltungId))
    )
    return {
      ...raum,
      vorhanden: addiere(belegungen),
      von: aufzaehlung(belegungen.map(({ unterveranstaltungId }) => namen.get(unterveranstaltungId) ?? '')),
      gesperrt: raum.reserviertFuer !== null,
    }
  })
const freiIn = (id: string) =>
  raeumeVon(id).reduce((n, { gesperrt, plaetze, vorhanden }) => n + (gesperrt ? 0 : Math.max(0, plaetze - personen(vorhanden))), 0)

const ziel = ref<string | number>(unterkunftId)
const optionen = computed(() => plan.unterkuenfte.map(({ id, name }) => ({ value: id, label: `${name}, ${freiIn(id)} frei` })))
const raeume = computed(() => raeumeVon(String(ziel.value)))

const getrennt = ref(true)
const zahlen = ref<Record<string, Zahlen>>({})
watch([ziel, getrennt], () => (zahlen.value = vorschlag(raeume.value, gesamt.value, getrennt.value)), { immediate: true })

const rest = (raum: (typeof raeume.value)[number]) =>
  raum.plaetze - personen(raum.vorhanden) - personen(zahlen.value[raum.id] ?? niemand)
const verteilt = computed(() => addiere(Object.values(zahlen.value)))
const fehlen = computed(() =>
  addiere([
    {
      weiblich: Math.max(0, gesamt.value.weiblich - verteilt.value.weiblich),
      maennlich: Math.max(0, gesamt.value.maennlich - verteilt.value.maennlich),
      divers: Math.max(0, gesamt.value.divers - verteilt.value.divers),
    },
  ])
)
const zuViele = computed(() => arten.filter(({ art }) => verteilt.value[art] > gesamt.value[art]))
const meldung = computed(() => {
  const anzahl = personen(gesamt.value)
  if (zuViele.value.length > 0) {
    const text = zuViele.value.map(({ art, name }) => `${verteilt.value[art]} statt ${gesamt.value[art]} ${name}`)
    return { gut: false, titel: 'Mehr Plätze vergeben als Personen da sind', text: `Eingetragen sind ${aufzaehlung(text)}.` }
  }
  if (personen(fehlen.value) > 0) {
    const titel = `${mehrzahl(personen(fehlen.value), 'Person hat', 'Personen haben')} noch keinen Platz`
    return { gut: false, titel, text: `Es fehlen ${zahlenText(fehlen.value)}. Du kannst sie später verteilen.` }
  }
  const benutzt = raeume.value.filter(({ id }) => personen(zahlen.value[id] ?? niemand) > 0)
  const ueber = benutzt.filter((raum) => rest(raum) < 0).map(({ name }) => name)
  if (ueber.length > 0) return { gut: false, titel: 'Nicht genug Plätze', text: `Zu viele Personen in ${aufzaehlung(ueber)}.` }
  const luecken = benutzt.filter((raum) => rest(raum) > 0)
  const uebrig = luecken.reduce((n, raum) => n + rest(raum), 0)
  const text =
    uebrig > 0
      ? `In ${aufzaehlung(luecken.map(({ name }) => name))} ${uebrig === 1 ? 'bleibt' : 'bleiben'} ${mehrzahl(uebrig, 'Platz', 'Plätze')} frei.`
      : 'Alle benutzten Räume sind voll.'
  return { gut: true, titel: anzahl === 1 ? 'Die Person hat einen Platz' : `Alle ${anzahl} Personen haben einen Platz`, text }
})

const bemerkung = ref('')
const { mutate: speichern, isPending } = useSpeichern(
  () =>
    apiClient.unterbringung.belegen.mutate({
      veranstaltungId,
      gruppenIds: gruppen.map(({ id }) => id),
      ersetzen,
      belegungen: aufteilen(gruppen, zahlen.value),
      bemerkung: bemerkung.value.trim() || undefined,
    }),
  {
    laedt: [['unterbringung'], ['anmeldung']],
    erfolg: () => `${aufzaehlung(gruppen.map(({ name }) => name))} untergebracht`,
    fehler: 'Die Verteilung konnte nicht gespeichert werden.',
    danach: () => emit('fertig'),
  }
)
</script>

<template>
  <FormDialog
    breit
    :title="titel"
    :description="`${mehrzahl(personen(gesamt), 'Person', 'Personen')}: ${zahlenText(gesamt)}${ersetzen ? '. Die bisherigen Räume werden frei.' : ''}`"
    action="Unterbringen"
    :saving="isPending"
    :disabled="zuViele.length > 0 || personen(verteilt) === 0"
    @submit="speichern()"
    @close="emit('close')"
  >
    <div class="grid grid-cols-1 items-center gap-x-7 gap-y-4 sm:grid-cols-2">
      <BasicSelect
        v-model="ziel"
        label="Unterkunft"
        :options="optionen"
      />
      <BasicSwitch
        v-model="getrennt"
        label="Getrennt nach Geschlecht verteilen"
        hinweis="Die Zahlen werden vorgeschlagen und lassen sich ändern."
      />
    </div>

    <p
      v-if="raeume.length === 0"
      class="mb-0"
    >
      Hier gibt es noch keine Räume.
    </p>
    <div
      v-else
      class="-mx-1.5 overflow-x-auto"
    >
      <table class="w-full [&_td]:px-1.5 [&_td]:py-[7px] max-sm:[&_td]:px-1 [&_th]:px-1.5 max-sm:[&_th]:px-1">
        <thead>
          <tr class="border-b-2 border-slate-300 text-left dark:border-gray-700 [&>th]:py-2 [&>th]:font-semibold">
            <th scope="col">Raum</th>
            <th scope="col">Plätze</th>
            <th
              scope="col"
              class="max-sm:hidden"
            >
              Belegt
            </th>
            <th
              v-for="{ art, name } in arten"
              :key="art"
              scope="col"
              class="first-letter:uppercase"
              :class="{ 'max-sm:hidden': gesamt[art] === 0 }"
            >
              {{ name }}
            </th>
            <th scope="col">Frei</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="raum in raeume"
            :key="raum.id"
            class="border-b border-gray-200 last:border-0 dark:border-gray-700"
            :class="{ 'bg-primary-50 dark:bg-primary-950': personen(zahlen[raum.id] ?? niemand) > 0 }"
          >
            <th
              scope="row"
              class="text-left"
              :class="personen(zahlen[raum.id] ?? niemand) > 0 ? 'font-semibold' : 'font-normal'"
            >
              {{ raum.name }}
            </th>
            <td class="tabular-nums">{{ raum.plaetze }}</td>
            <td class="max-sm:hidden">
              <span :title="raum.von">{{ personen(raum.vorhanden) || '' }}</span>
              <span
                v-if="raum.von"
                class="block max-w-28 truncate text-xs text-slate-600 dark:text-gray-400"
                :title="raum.von"
                >{{ raum.von }}</span
              >
            </td>
            <td
              v-if="raum.gesperrt"
              :colspan="arten.length"
              class="text-slate-600 dark:text-gray-400"
            >
              Reserviert: {{ raum.reserviertFuer }}
            </td>
            <template v-else-if="zahlen[raum.id]">
              <td
                v-for="{ art, name } in arten"
                :key="art"
                :class="{ 'max-sm:hidden': gesamt[art] === 0 }"
              >
                <ZahlFeld
                  v-model="zahlen[raum.id]![art]"
                  :label="`${raum.name}, ${name}`"
                  sofort
                />
              </td>
            </template>
            <td
              class="whitespace-nowrap tabular-nums"
              :class="rest(raum) < 0 ? 'font-semibold text-red-700 dark:text-red-400' : { 'text-slate-600 dark:text-gray-400': rest(raum) === 0 }"
            >
              <template v-if="!raum.gesperrt">
                {{ rest(raum) < 0 ? `${-rest(raum)} zu viel` : rest(raum) === 0 ? 'voll' : rest(raum) }}
              </template>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <Hinweis :art="meldung.gut ? 'gut' : 'warnung'">
      <b class="block font-semibold">{{ meldung.titel }}</b>
      {{ meldung.text }}
    </Hinweis>
    <BasicInput
      v-model="bemerkung"
      label="Bemerkung"
      placeholder="z.B. Familienzimmer"
      :maxlength="200"
    />
  </FormDialog>
</template>
