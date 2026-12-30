<script setup lang="ts">
import { ExclamationTriangleIcon } from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'
import { computed, ref, watch } from 'vue'

import { apiClient } from '@/api'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import { useRollenAenderung } from '@/components/rollen/useRollenAenderung'
import Button from '@/components/UIComponents/Button.vue'
import FormSheet from '@/components/UIComponents/FormSheet.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import { nachtName } from '@/helpers/naechte'
import { aufzaehlung } from '@/helpers/aufzaehlung'
import { mahlzeitenNachWechsel, vorOrt } from '@codeanker/api'
import { dayjs } from '@codeanker/helpers'
import { artNamen, arten, tage } from '../Verpflegung/rechnen'
import { freieBetten, name, type Crew, type Person } from './rechnen'
import { crewLaedt, useCrew } from './useCrew'
import Zeitraum from './Zeitraum.vue'

const { crew, person } = defineProps<{
  crew: Crew
  person: Person
  /** Auch nach dem Bett fragen, für alle, die nicht ziehen können */
  mitBett?: boolean
}>()
const emit = defineEmits<{ close: [] }>()
const { darfHier, veranstaltungId } = useCrew()

// Zeitraum und Mahlzeiten
const dort = vorOrt(person)
const zeitraum = ref({
  anreise: dort?.von ?? crew.beginn,
  abreise: dort?.bis ?? crew.ende,
  naechte: person.naechte,
})
const mahlzeitIds = ref(person.mahlzeitIds)
watch(zeitraum, (nachher, vorher) => {
  mahlzeitIds.value = mahlzeitenNachWechsel(crew.mahlzeiten, { vorher, nachher, gewaehlt: mahlzeitIds.value })
})
const esstage = computed(() =>
  tage(crew.mahlzeiten).filter(
    ({ datum, mahlzeiten }) =>
      (zeitraum.value.anreise <= datum && datum <= zeitraum.value.abreise) ||
      mahlzeiten.some(({ id }) => mahlzeitIds.value.includes(id))
  )
)
const essarten = computed(() => arten.filter((art) => crew.mahlzeiten.some(({ type }) => type === art)))
function wechsle(id: string) {
  mahlzeitIds.value = mahlzeitIds.value.includes(id)
    ? mahlzeitIds.value.filter((m) => m !== id)
    : [...mahlzeitIds.value, id]
}

// Aufgabe und Zimmer
const aufgabeId = ref(person.aufgabeId ?? '')
const raumId = ref(person.raumId ?? '')
const bett = ref(person.bett ?? 0)
watch(raumId, () => (bett.value = 0))
const haeuser = computed(() =>
  crew.haeuser
    .map((haus) => ({ ...haus, raeume: haus.raeume.filter(({ ausschreibungIds }) => ausschreibungIds.includes(person.ausschreibungId)) }))
    .filter(({ raeume }) => raeume.length > 0)
)
const zimmer = computed(() => haeuser.value.flatMap((haus) => haus.raeume.map((raum) => ({ ...raum, haus: haus.name }))))
const raum = computed(() => zimmer.value.find(({ id }) => id === raumId.value))
const andere = computed(() => crew.personen.filter(({ id }) => id !== person.id))
const volleNaechte = computed(() =>
  raum.value ? zeitraum.value.naechte.filter((nacht) => freieBetten(raum.value!, andere.value, nacht) < 1) : []
)
const nochFrei = computed(() =>
  haeuser.value
    .filter(({ raeume }) =>
      raeume.some((r) => r.id !== raumId.value && zeitraum.value.naechte.every((nacht) => freieBetten(r, andere.value, nacht) > 0))
    )
    .map((haus) => haus.name)
)

// Rolle
const vergibtRollen = computed(() => darfHier('einstellungen.bearbeiten'))
const [bisher] = person.person.konto?.rollen ?? []
const rolleId = ref(bisher?.id ?? '')
const { data: rollen } = useQuery({
  queryKey: ['rolle', 'vergebbar', { veranstaltungId }],
  queryFn: () => apiClient.rolle.vergebbar.query({ veranstaltungId: veranstaltungId.value }),
  enabled: vergibtRollen,
})
const rollenOptionen = computed(() => {
  const liste = (rollen.value ?? []).map(({ id, name }) => ({ value: id, label: name }))
  // Eine Rolle, die man selbst nicht vergeben darf, steht trotzdem da
  if (bisher && !liste.some(({ value }) => value === bisher.id)) liste.push({ value: bisher.id, label: bisher.name })
  return [{ value: '', label: 'Keine' }, ...liste]
})
const empfaenger = computed(() => {
  const { konto, email, firstname, lastname } = person.person
  if (konto) return { accountId: konto.id }
  return email ? { email, firstname, lastname } : undefined
})
const rollenNeuLaden = useRollenAenderung()
async function speichereRolle() {
  if (rolleId.value === (bisher?.id ?? '')) return
  if (rolleId.value && empfaenger.value) {
    await apiClient.rolle.vergeben.mutate({
      person: empfaenger.value,
      rolleId: rolleId.value,
      ziele: { veranstaltungIds: [veranstaltungId.value!] },
      zeitraum: { von: null, bis: null },
    })
  }
  // Erst danach, sonst stünde die Person ohne Rolle da, falls das Vergeben scheitert
  if (bisher) await apiClient.rolle.vergabeRemove.mutate({ art: 'rolle', id: bisher.vergabeId })
  await rollenNeuLaden()
}

const { mutate: speichern, isPending } = useSpeichern(
  async () => {
    await apiClient.crew.patch.mutate({
      anmeldungId: person.id,
      data: {
        zeitraum: zeitraum.value,
        mahlzeitIds: mahlzeitIds.value,
        aufgabeId: aufgabeId.value || null,
        raumId: raumId.value || null,
        bett: raumId.value && bett.value ? bett.value : null,
      },
    })
    await speichereRolle()
  },
  {
    laedt: crewLaedt,
    erfolg: 'Änderungen gespeichert',
    fehler: 'Die Änderungen konnten nicht gespeichert werden.',
    danach: () => emit('close'),
  }
)
</script>

<template>
  <FormSheet
    :title="name(person)"
    :description="`Crew, angemeldet am ${dayjs(person.createdAt).format('D. MMMM')}`"
    :saving="isPending"
    @submit="speichern()"
    @close="emit('close')"
  >
    <Zeitraum
      v-model="zeitraum"
      :naechte="crew.naechte"
    />
    <p
      v-if="person.ankunft || person.unterkunftWunsch"
      class="mb-0 text-slate-600 dark:text-gray-400"
    >
      <template v-if="person.ankunft">Kommt ungefähr um {{ person.ankunft }} Uhr an. </template>
      <template v-if="person.unterkunftWunsch">Wunsch zur Unterkunft: {{ person.unterkunftWunsch }}</template>
    </p>
    <div class="grid grid-cols-2 gap-3.5">
      <BasicSelect
        v-model="aufgabeId"
        label="Aufgabe"
        :options="[{ value: '', label: 'Noch keine' }, ...crew.aufgaben.map((a) => ({ value: a.id, label: a.name }))]"
      />
      <BasicSelect
        v-model="raumId"
        label="Zimmer"
        :options="[{ value: '', label: 'Noch keins' }, ...zimmer.map((r) => ({ value: r.id, label: haeuser.length > 1 ? `${r.haus}, ${r.name}` : r.name }))]"
      />
      <BasicSelect
        v-if="mitBett && raum"
        v-model="bett"
        class="col-start-2"
        label="Bett"
        :options="[
          { value: 0, label: 'Das nächste freie' },
          ...Array.from({ length: raum.betten }, (_, i) => ({ value: i + 1, label: `Bett ${i + 1}` })),
        ]"
      />
    </div>
    <div
      v-if="raum && volleNaechte.length > 0"
      class="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 dark:border-red-800 dark:bg-red-950"
      role="status"
    >
      <ExclamationTriangleIcon
        class="size-5 shrink-0 text-red-700 dark:text-red-300"
        aria-hidden="true"
      />
      <p class="mb-0">
        <b class="font-semibold"
          >{{ raum.name }} ist in {{ volleNaechte.length === 1 ? 'der Nacht' : 'den Nächten' }}
          {{ aufzaehlung(volleNaechte.map(nachtName)) }} voll.</b
        >
        {{
          nochFrei.length > 0
            ? `Frei sind dann noch Betten in ${aufzaehlung(nochFrei)}.`
            : 'Auch in den anderen Zimmern der Crew ist dann kein Bett frei.'
        }}
      </p>
    </div>

    <section
      v-if="esstage.length > 0"
      aria-labelledby="crew-mahlzeiten"
    >
      <h3
        id="crew-mahlzeiten"
        class="mb-0 text-[15px] font-semibold"
      >
        Mahlzeiten
      </h3>
      <p class="mb-1 text-slate-600 dark:text-gray-400">Aus dem Zeitraum vorbelegt, einzeln änderbar.</p>
      <table class="w-full">
        <thead>
          <tr class="text-[13px] text-slate-600 dark:text-gray-400">
            <th><span class="sr-only">Tag</span></th>
            <th
              v-for="art in essarten"
              :key="art"
              scope="col"
              class="pb-1 text-center font-medium"
            >
              {{ artNamen[art].replace('essen', '') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="tag in esstage"
            :key="tag.wert"
            class="border-t border-gray-200 dark:border-gray-700"
          >
            <th
              scope="row"
              class="py-2 text-left font-medium"
            >
              {{ dayjs(tag.datum).format('dd DD.MM.') }}
            </th>
            <td
              v-for="art in essarten"
              :key="art"
              class="py-2 text-center"
            >
              <input
                v-for="mahlzeit in tag.mahlzeiten.filter(({ type }) => type === art)"
                :key="mahlzeit.id"
                type="checkbox"
                :aria-label="`${artNamen[art]} am ${dayjs(tag.datum).format('dddd')}`"
                :checked="mahlzeitIds.includes(mahlzeit.id)"
                @change="wechsle(mahlzeit.id)"
              />
            </td>
          </tr>
        </tbody>
      </table>
    </section>

    <div v-if="vergibtRollen">
      <BasicSelect
        v-model="rolleId"
        label="Rolle in der Plattform"
        :options="rollenOptionen"
        :disabled="!empfaenger"
      />
      <p class="mb-0 mt-1.5 text-sm text-slate-600 dark:text-gray-400">
        <template v-if="!empfaenger">Dafür fehlt eine E-Mail-Adresse bei der Person.</template>
        <template v-else-if="rolleId && rolleId !== bisher?.id">Die Person bekommt dazu eine E-Mail.</template>
        <template v-else>Nur nötig, wenn die Person hier selbst arbeitet, zum Beispiel Anwesenheit abhakt.</template>
      </p>
    </div>

    <template #aktionen>
      <Button
        v-if="darfHier('anmeldungen.ansehen')"
        color="outline"
        class="mr-auto"
        :to="{ name: 'Verwaltung Veranstaltung Anmeldung', params: { veranstaltungId, anmeldungId: person.id } }"
        >Anmeldung öffnen</Button
      >
    </template>
  </FormSheet>
</template>
