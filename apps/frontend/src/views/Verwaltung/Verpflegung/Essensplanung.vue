<script setup lang="ts">
import { CheckIcon, EllipsisHorizontalIcon } from '@heroicons/vue/24/outline'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { apiClient } from '@/api'
import Auswahl from '@/components/BasicInputs/Auswahl.vue'
import ActionMenu from '@/components/UIComponents/ActionMenu.vue'
import BelegungsBalken from '@/components/UIComponents/BelegungsBalken.vue'
import Button from '@/components/UIComponents/Button.vue'
import Hinweis from '@/components/UIComponents/Hinweis.vue'
import Umschalter from '@/components/UIComponents/Umschalter.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import EssSymbol from './EssSymbol.vue'
import {
  abweichendeTage,
  artNamen,
  belegt,
  einteilung,
  fehlendeArten,
  geplanteArten,
  hinweise,
  schichtText,
  summe,
  tage,
  type Art,
  type Gruppe,
  type Schicht,
} from './rechnen'
import { useVerpflegung } from './useVerpflegung'

/** Solange der Drawer offen ist, braucht es den Knopf dorthin nicht */
defineProps<{ stelltEin?: boolean }>()
const emit = defineEmits<{ einstellen: [] }>()

const route = useRoute()
const router = useRouter()
const { verpflegung, bearbeitbar } = useVerpflegung()

const alleTage = computed(() => tage(verpflegung.value?.mahlzeiten ?? []))
/** Ohne Tag gilt die Einteilung für die ganze Veranstaltung */
const tag = computed(() => alleTage.value.find(({ wert }) => wert === route.query.tag))
const giltFuer = computed({
  get: () => tag.value?.wert ?? '',
  set: (wert) => router.replace({ query: wert ? { tag: wert } : {} }),
})
const tagOptionen = computed(() => [
  { wert: '', text: 'Alle Tage' },
  ...alleTage.value.map(({ wert, kurz }) => ({ wert, text: kurz })),
])

const essarten = [
  { art: 'OMNIVOR', feld: 'omnivor', name: 'Omnivor' },
  { art: 'VEGETARISCH', feld: 'vegetarisch', name: 'Vegetarisch' },
  { art: 'VEGAN', feld: 'vegan', name: 'Vegan' },
] as const

/** Mahlzeiten mit ihren Schichten, daraus entstehen die Spalten */
const spalten = computed(() =>
  geplanteArten(verpflegung.value!, tag.value)
    .map((art) => ({ art, schichten: verpflegung.value!.schichten.filter(({ type }) => type === art) }))
    .filter(({ schichten }) => schichten.length > 0)
)
const bloecke = computed(() => {
  const { orte, gruppen } = verpflegung.value!
  const da = gruppen.filter(({ gesamt }) => gesamt.personen > 0)
  return [...orte, undefined]
    .map((ort) => {
      const hier = da.filter(({ essensortId }) => essensortId === (ort?.id ?? null))
      return { ort, gruppen: hier, summe: summe(hier.map(({ gesamt }) => gesamt)) }
    })
    .filter(({ ort, gruppen }) => ort || gruppen.length > 0)
})
const eingerichtet = computed(() => verpflegung.value!.orte.length > 0 && verpflegung.value!.schichten.length > 0)
const auffaellig = computed(() => hinweise(verpflegung.value!, tag.value))
const orte = computed(() => verpflegung.value!.orte.map(({ id, name }) => ({ wert: id, text: name })))

const fehlt = (gruppe: Gruppe) =>
  gruppe.essensortId === null ? [] : fehlendeArten(verpflegung.value!, gruppe, tag.value).map((art) => artNamen[art])
const anders = (gruppe: Gruppe) => (tag.value ? [] : abweichendeTage(gruppe, alleTage.value).map(({ kurz }) => kurz))
const voll = (ortId: string, plaetze: number, schicht: Schicht) =>
  verpflegung.value!.warnen && belegt(verpflegung.value!, ortId, schicht, tag.value) > plaetze

const isstHier = (gruppe: Gruppe, { id, type }: Schicht) => einteilung(gruppe, tag.value, type).schichtId === id

const laedt = [['verpflegung']]
const { mutate: ortSetzen } = useSpeichern(
  (input: { gruppeId: string; essensortId: string | null }) => apiClient.verpflegung.essensortSetzen.mutate(input),
  { laedt, fehler: 'Der Essensort konnte nicht gespeichert werden.' }
)
const { mutate: schichtSetzen, isPending } = useSpeichern(
  (input: { gruppeId: string; type: Art; schichtId: string | null }) =>
    apiClient.verpflegung.schichtSetzen.mutate({ ...input, datum: tag.value?.datum ?? null }),
  { laedt, fehler: 'Die Schicht konnte nicht gespeichert werden.' }
)
/** Ein zweiter Klick auf die gewählte Schicht nimmt die Gliederung wieder heraus */
function umschalten(gruppe: Gruppe, schicht: Schicht) {
  const { id, type } = schicht
  if (isPending.value) return
  schichtSetzen({ gruppeId: gruppe.id, type, schichtId: isstHier(gruppe, schicht) ? null : id })
}
const verschieben = (gruppe: Gruppe) => [
  ...verpflegung
    .value!.orte.filter(({ id }) => id !== gruppe.essensortId)
    .map(({ id, name }) => ({
      name: `Zu ${name} verschieben`,
      onSelect: () => ortSetzen({ gruppeId: gruppe.id, essensortId: id }),
    })),
  { name: 'Essensort entfernen', onSelect: () => ortSetzen({ gruppeId: gruppe.id, essensortId: null }) },
]
</script>

<template>
  <div v-if="verpflegung">
    <div
      v-if="!eingerichtet"
      class="card max-w-2xl"
    >
      <h2 class="mb-1 text-lg font-semibold">Zuerst Orte und Schichten festlegen</h2>
      <p>
        Für die Planung braucht es mindestens einen Essensort und eine Schicht. Danach ordnest du die Gliederungen zu, und
        jede sieht ihre Essenszeiten.
      </p>
      <Button
        v-if="bearbeitbar && !stelltEin"
        @click="emit('einstellen')"
        >Orte und Schichten festlegen</Button
      >
    </div>
    <template v-else>
      <div class="mb-3.5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div class="flex min-w-0 max-w-full items-center gap-3.5">
          <span class="shrink-0 font-medium">Gilt für</span>
          <Umschalter
            v-model="giltFuer"
            class="min-w-0"
            :optionen="tagOptionen"
            label="Gilt für"
          />
        </div>
        <ul class="flex gap-4 text-slate-600 dark:text-gray-400">
          <li
            v-for="{ art, name } in essarten"
            :key="art"
            class="flex items-center gap-1.5"
          >
            <EssSymbol :art="art" />{{ name }}
          </li>
        </ul>
      </div>

      <Hinweis
        v-if="auffaellig.voll || auffaellig.offen.length > 0"
        art="warnung"
        class="mb-4"
      >
        <b
          v-if="auffaellig.voll"
          class="font-semibold"
          >{{ auffaellig.voll }}
        </b>
        {{ auffaellig.offen.join(' ') }}
      </Hinweis>

      <div class="planung overflow-x-auto max-md:hidden">
        <table class="w-full tabular-nums">
          <thead>
            <tr>
              <td colspan="5" />
              <th
                v-for="{ art, schichten } in spalten"
                :key="art"
                scope="colgroup"
                :colspan="schichten.length"
                class="beginn"
              >
                {{ artNamen[art] }}
              </th>
            </tr>
            <tr class="border-b-[3px] border-slate-300 dark:border-gray-700">
              <th
                scope="col"
                class="!text-left"
              >
                Gliederung
              </th>
              <th
                scope="col"
                class="!text-right"
              >
                Personen
              </th>
              <th
                v-for="{ art, name } in essarten"
                :key="art"
                scope="col"
                class="!text-right"
              >
                <EssSymbol
                  :art="art"
                  :name="name"
                />
              </th>
              <template
                v-for="{ art, schichten } in spalten"
                :key="art"
              >
                <th
                  v-for="(schicht, i) in schichten"
                  :key="schicht.id"
                  scope="col"
                  class="whitespace-nowrap !font-normal text-slate-600 dark:text-gray-400"
                  :class="{ beginn: i === 0 }"
                >
                  {{ schicht.von }}<br />bis {{ schicht.bis }}
                </th>
              </template>
            </tr>
          </thead>
          <tbody
            v-for="{ ort, gruppen, summe: zahlen } in bloecke"
            :key="ort?.id ?? ''"
          >
            <tr class="bg-slate-100 dark:bg-slate-800 [&>*]:py-3">
              <th
                scope="rowgroup"
                class="!text-left"
              >
                <b class="block text-[16px] font-semibold">{{ ort?.name ?? 'Ohne Essensort' }}</b>
                <span
                  v-if="ort"
                  class="text-sm font-normal text-slate-600 dark:text-gray-400"
                  >{{ ort.plaetze }} Plätze{{ ort.verantwortlich ? `, ${ort.verantwortlich}` : '' }}</span
                >
              </th>
              <td class="zahl font-semibold">{{ zahlen.personen }}</td>
              <td
                v-for="{ feld } in essarten"
                :key="feld"
                class="zahl font-semibold"
              >
                {{ zahlen[feld] }}
              </td>
              <template
                v-for="{ art, schichten } in spalten"
                :key="art"
              >
                <td
                  v-for="(schicht, i) in schichten"
                  :key="schicht.id"
                  class="text-center"
                  :class="{ beginn: i === 0 }"
                >
                  <template v-if="ort">
                    <span
                      class="mb-1 block whitespace-nowrap"
                      :class="{ 'text-red-700 dark:text-red-400': voll(ort.id, ort.plaetze, schicht) }"
                      ><b class="font-semibold">{{ belegt(verpflegung, ort.id, schicht, tag) }}</b> von {{ ort.plaetze }}</span
                    >
                    <BelegungsBalken
                      :belegt="belegt(verpflegung, ort.id, schicht, tag)"
                      :plaetze="ort.plaetze"
                      :zu-viel="voll(ort.id, ort.plaetze, schicht)"
                      ohne-text
                    />
                  </template>
                </td>
              </template>
            </tr>
            <tr
              v-for="(gruppe, zeile) in gruppen"
              :key="gruppe.id"
              :class="
                fehlt(gruppe).length > 0
                  ? 'bg-yellow-50 dark:bg-yellow-950'
                  : zeile % 2 === 1 && 'bg-slate-50 dark:bg-slate-900'
              "
            >
              <th
                scope="row"
                class="!text-left"
              >
                <span class="flex items-center justify-between gap-2">
                  <span>
                    {{ gruppe.name }}
                    <span
                      v-if="fehlt(gruppe).length > 0"
                      class="block text-sm font-normal text-red-800 dark:text-red-400"
                      >{{ fehlt(gruppe).join(' und ') }} {{ fehlt(gruppe).length === 1 ? 'fehlt' : 'fehlen' }}</span
                    >
                    <span
                      v-if="anders(gruppe).length > 0"
                      class="block text-sm font-normal text-slate-600 dark:text-gray-400"
                      >anders am {{ anders(gruppe).join(', ') }}</span
                    >
                  </span>
                  <ActionMenu
                    v-if="ort && bearbeitbar"
                    :items="verschieben(gruppe)"
                  >
                    <button
                      type="button"
                      class="rounded p-0.5 text-slate-500 hover:text-primary-700 dark:text-gray-400"
                      :aria-label="`Essensort von ${gruppe.name} ändern`"
                      title="Essensort ändern"
                    >
                      <EllipsisHorizontalIcon class="size-5" />
                    </button>
                  </ActionMenu>
                </span>
              </th>
              <td class="zahl font-semibold">{{ gruppe.gesamt.personen }}</td>
              <td
                v-for="{ feld } in essarten"
                :key="feld"
                class="zahl"
                :class="{ 'text-slate-600 dark:text-gray-400': gruppe.gesamt[feld] === 0 }"
              >
                {{ gruppe.gesamt[feld] }}
              </td>
              <td
                v-if="!ort"
                :colspan="spalten.reduce((n, { schichten }) => n + schichten.length, 0)"
                class="beginn"
              >
                <div class="max-w-72">
                <Auswahl
                  v-if="bearbeitbar"
                  :label="`Essensort für ${gruppe.name}`"
                  platzhalter="Essensort wählen"
                  offen
                  :optionen="orte"
                  @waehlen="(essensortId) => ortSetzen({ gruppeId: gruppe.id, essensortId })"
                />
                </div>
              </td>
              <template v-else>
                <template
                  v-for="{ art, schichten } in spalten"
                  :key="art"
                >
                  <td
                    v-for="(schicht, i) in schichten"
                    :key="schicht.id"
                    :class="{ beginn: i === 0 }"
                  >
                    <button
                      type="button"
                      class="feld"
                      :class="{ gewaehlt: isstHier(gruppe, schicht) }"
                      :aria-pressed="isstHier(gruppe, schicht)"
                      :aria-label="`${gruppe.name}, ${artNamen[art]} ${schichtText(schicht)}`"
                      :disabled="!bearbeitbar"
                      @click="umschalten(gruppe, schicht)"
                    >
                      <template v-if="isstHier(gruppe, schicht)"
                        ><CheckIcon class="size-4" />{{ einteilung(gruppe, tag, art).personen }}</template
                      >
                    </button>
                  </td>
                </template>
              </template>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Auf dem Smartphone passen die Schichten nicht nebeneinander -->
      <section
        v-for="{ ort, gruppen, summe: zahlen } in bloecke"
        :key="ort?.id ?? ''"
        class="mb-7 md:hidden"
      >
        <h2 class="mb-0 text-lg font-semibold">{{ ort?.name ?? 'Ohne Essensort' }}</h2>
        <p class="mb-3 text-slate-600 dark:text-gray-400">
          {{ zahlen.personen }} Personen{{ ort ? `, ${ort.plaetze} Plätze je Schicht` : '' }}
        </p>
        <ul
          v-if="ort"
          class="mb-2 flex flex-col gap-2 rounded-xl bg-slate-100 p-3.5 dark:bg-slate-800"
        >
          <template
            v-for="{ art, schichten } in spalten"
            :key="art"
          >
            <li
              v-for="schicht in schichten"
              :key="schicht.id"
            >
              <span class="mb-1 flex justify-between gap-2">
                {{ artNamen[art] }}, {{ schicht.von }}
                <span :class="{ 'text-red-700 dark:text-red-400': voll(ort.id, ort.plaetze, schicht) }"
                  >{{ belegt(verpflegung, ort.id, schicht, tag) }} von {{ ort.plaetze }}</span
                >
              </span>
              <BelegungsBalken
                :belegt="belegt(verpflegung, ort.id, schicht, tag)"
                :plaetze="ort.plaetze"
                :zu-viel="voll(ort.id, ort.plaetze, schicht)"
                ohne-text
              />
            </li>
          </template>
        </ul>
        <ul>
          <li
            v-for="gruppe in gruppen"
            :key="gruppe.id"
            class="border-b border-gray-200 py-3.5 dark:border-gray-700"
          >
            <div class="mb-1.5 flex justify-between gap-3">
              <b class="font-semibold">{{ gruppe.name }}</b>
              <span class="shrink-0">{{ gruppe.gesamt.personen }}</span>
            </div>
            <Auswahl
              :label="`Essensort für ${gruppe.name}`"
              platzhalter="Essensort wählen"
              :wert="gruppe.essensortId ?? undefined"
              :offen="!ort"
              :optionen="orte"
              :disabled="!bearbeitbar"
              @waehlen="(essensortId) => ortSetzen({ gruppeId: gruppe.id, essensortId })"
            />
            <div
              v-if="ort"
              class="mt-2 flex flex-col gap-2"
            >
              <div
                v-for="{ art, schichten } in spalten"
                :key="art"
                class="grid grid-cols-[100px_minmax(0,1fr)] items-center gap-2"
              >
                <span>{{ artNamen[art] }}</span>
                <Auswahl
                  :label="`${artNamen[art]} für ${gruppe.name}`"
                  platzhalter="Schicht wählen"
                  :wert="einteilung(gruppe, tag, art).schichtId ?? undefined"
                  :offen="einteilung(gruppe, tag, art).schichtId === null"
                  :optionen="schichten.map((schicht) => ({ wert: schicht.id, text: schichtText(schicht) }))"
                  :disabled="!bearbeitbar"
                  @waehlen="(schichtId) => schichtSetzen({ gruppeId: gruppe.id, type: art, schichtId })"
                />
              </div>
            </div>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>

<style scoped>
.planung :is(th, td) {
  @apply px-1.5 py-1 align-middle;
}
.planung thead th {
  @apply pb-2 text-center align-bottom font-semibold;
}
.planung .zahl {
  @apply text-right;
}
.planung .beginn {
  @apply border-l border-gray-200 dark:border-gray-700;
}
.feld {
  @apply flex h-[30px] w-full min-w-[68px] items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white font-semibold text-primary-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-700 enabled:hover:border-primary-600 dark:border-gray-600 dark:bg-transparent dark:text-primary-200;
}
.feld.gewaehlt {
  @apply border-primary-200 bg-primary-200 dark:border-primary-800 dark:bg-primary-800;
}
</style>
