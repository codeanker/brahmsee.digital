<script setup lang="ts">
import { LockClosedIcon, PlusIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { refDebounced } from '@vueuse/core'
import { computed, ref } from 'vue'

import { apiClient } from '@/api'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import ActionMenu from '@/components/UIComponents/ActionMenu.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import Dialog from '@/components/UIComponents/Dialog.vue'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import { getAnmeldungStatusColor } from '@/helpers/getAnmeldungStatusColors'
import { mehrzahl } from '@/helpers/mehrzahl'
import {
  AnmeldungStatusMapping,
  EssgewohnheitMapping,
  getEnumOptions,
  leereAuswahl,
  NahrungsmittelIntoleranzMapping,
  type Auswahl,
} from '@codeanker/api'
import EmpfaengerTabelle from './EmpfaengerTabelle.vue'
import { useBereich } from './useEmails'

/** Wer die E-Mail bekommt. Zeigt sofort, wie viele Personen und Adressen das sind. */
const { programmhinweis } = defineProps<{ programmhinweis: boolean }>()
const auswahl = defineModel<Auswahl>({ required: true })

const { bereich, inGliederung, optionen } = useBereich()

const gruppen = computed(() => [
  { value: 'TEILNEHMENDE', label: 'Teilnehmende' },
  ...(inGliederung.value ? [] : [
    { value: 'CREW', label: 'Crew' },
    { value: 'GLIEDERUNGEN', label: 'Ansprechpersonen der Gliederungen' },
  ]),
])
const gruppe = computed({
  get: () => auswahl.value.gruppe,
  // Status und Bedingungen passen nicht zu jeder Gruppe, sie beginnt deshalb ohne
  set: (wert) => {
    offen.value = []
    auswahl.value = {
      ...leereAuswahl,
      gruppe: wert,
      gliederungIds: wert === 'CREW' ? [] : auswahl.value.gliederungIds,
    }
  },
})
const gliederungen = computed(() => (optionen.value?.gliederungen ?? []).map(({ id, name }) => ({ value: id, label: name })))
const statusOptionen = getEnumOptions(AnmeldungStatusMapping).map(({ label, value }) => ({
  value,
  label,
  dotClass: `bg-${getAnmeldungStatusColor(value)}-600`,
}))
const mitBedingungen = computed(() => auswahl.value.gruppe !== 'GLIEDERUNGEN' && auswahl.value.anmeldungIds.length === 0)

type Bedingung = 'foto' | 'tshirt' | 'alter' | 'essgewohnheit' | 'intoleranz'
/** Zeilen, die schon da sind, aber noch keinen Wert haben */
const offen = ref<Bedingung[]>([])
const bedingungen = computed<{ art: Bedingung; name: string; aktiv: boolean; erlaubt: boolean }[]>(() => {
  const { fotoFehlt, tshirtFehlt, alterVon, alterBis, essgewohnheit, intoleranz } = auswahl.value
  const verpflegung = optionen.value?.darf.verpflegung ?? false
  return [
    { art: 'foto', name: 'Foto fehlt', aktiv: fotoFehlt, erlaubt: optionen.value?.fotoAbfragen ?? false },
    { art: 'tshirt', name: 'T-Shirt-Größe fehlt', aktiv: tshirtFehlt, erlaubt: true },
    { art: 'alter', name: 'Alter', aktiv: alterVon !== null || alterBis !== null, erlaubt: true },
    { art: 'essgewohnheit', name: 'Ernährung', aktiv: essgewohnheit !== null, erlaubt: verpflegung },
    { art: 'intoleranz', name: 'Unverträglichkeit', aktiv: intoleranz !== null, erlaubt: verpflegung },
  ]
})
const gezeigte = computed(() => bedingungen.value.filter(({ art, aktiv }) => aktiv || offen.value.includes(art)))
const weitere = computed(() =>
  bedingungen.value
    .filter((bedingung) => bedingung.erlaubt && !gezeigte.value.includes(bedingung))
    .map(({ art, name }) => ({ name, onSelect: () => setze(art) }))
)
const beispiel = computed(() =>
  new Intl.ListFormat('de', { type: 'disjunction' }).format([
    ...(optionen.value?.fotoAbfragen ? ['Foto fehlt'] : []),
    'Alter',
    ...(optionen.value?.darf.verpflegung ? ['Verpflegung'] : []),
  ])
)
function setze(art: Bedingung) {
  if (art === 'foto') auswahl.value.fotoFehlt = true
  else if (art === 'tshirt') auswahl.value.tshirtFehlt = true
  else offen.value.push(art)
}
function entferne(art: Bedingung) {
  offen.value = offen.value.filter((eintrag) => eintrag !== art)
  if (art === 'foto') auswahl.value.fotoFehlt = false
  if (art === 'tshirt') auswahl.value.tshirtFehlt = false
  if (art === 'alter') auswahl.value = { ...auswahl.value, alterVon: null, alterBis: null }
  if (art === 'essgewohnheit') auswahl.value.essgewohnheit = null
  if (art === 'intoleranz') auswahl.value.intoleranz = null
}
function setzeAlter(grenze: 'alterVon' | 'alterBis', event: Event) {
  const text = (event.target as HTMLInputElement).value.trim()
  auswahl.value[grenze] = /^\d{1,2}$/.test(text) ? Number(text) : null
}

const eingabe = computed(() => ({ bereich: bereich.value, auswahl: { ...auswahl.value }, programmhinweis }))
const ruhig = refDebounced(eingabe, 300)
const { data: empfaenger, error } = useQuery({
  queryKey: ['email', 'empfaenger', ruhig],
  queryFn: () => apiClient.email.empfaenger.query(ruhig.value),
  placeholderData: keepPreviousData,
  retry: false,
})
const listeOffen = ref(false)
</script>

<template>
  <Card title="An wen?">
    <div class="flex flex-col gap-4">
      <p
        v-if="inGliederung"
        class="mb-0 flex items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-700 dark:bg-gray-800"
      >
        <LockClosedIcon
          class="size-5 shrink-0 text-gray-600 dark:text-gray-400"
          aria-hidden="true"
        />
        Du erreichst nur Personen, die über die {{ optionen?.gliederung?.name }} angemeldet sind.
      </p>
      <div
        v-if="auswahl.anmeldungIds.length > 0"
        class="flex flex-wrap items-center justify-between gap-3"
      >
        <span class="font-medium">{{
          mehrzahl(auswahl.anmeldungIds.length, 'ausgewählte Person', 'ausgewählte Personen')
        }}</span>
        <Button
          color="outline"
          @click="auswahl = { ...leereAuswahl }"
          >Andere Auswahl</Button
        >
      </div>
      <div
        v-else
        class="felder-zeile"
      >
        <BasicSelect
          v-model="gruppe"
          label="Gruppe"
          :options="gruppen"
        />
        <BasicSelect
          v-if="!inGliederung && auswahl.gruppe !== 'CREW'"
          v-model="auswahl.gliederungIds"
          label="Gliederung"
          multiple
          :placeholder="`Alle ${gliederungen.length} Gliederungen`"
          :options="gliederungen"
        />
        <BasicSelect
          v-if="mitBedingungen"
          v-model="auswahl.status"
          label="Status"
          :options="statusOptionen"
        />
      </div>
      <template v-if="mitBedingungen">
        <div
          v-for="{ art, name } in gezeigte"
          :key="art"
          class="flex flex-wrap items-center gap-3"
        >
          <span class="min-w-32 font-medium">{{ name }}</span>
          <span
            v-if="art === 'alter'"
            class="flex items-center gap-2"
          >
            von
            <input
              :value="auswahl.alterVon ?? ''"
              class="input-style !w-16"
              inputmode="numeric"
              maxlength="2"
              aria-label="Alter von"
              @change="setzeAlter('alterVon', $event)"
            />
            bis
            <input
              :value="auswahl.alterBis ?? ''"
              class="input-style !w-16"
              inputmode="numeric"
              maxlength="2"
              aria-label="Alter bis"
              @change="setzeAlter('alterBis', $event)"
            />
            Jahre
          </span>
          <BasicSelect
            v-else-if="art === 'essgewohnheit'"
            v-model="auswahl.essgewohnheit as string"
            name="Ernährung"
            :options="getEnumOptions(EssgewohnheitMapping)"
          />
          <BasicSelect
            v-else-if="art === 'intoleranz'"
            v-model="auswahl.intoleranz as string"
            name="Unverträglichkeit"
            :options="getEnumOptions(NahrungsmittelIntoleranzMapping)"
          />
          <button
            type="button"
            class="rounded-lg border border-gray-200 p-1.5 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800"
            :aria-label="`Bedingung „${name}“ entfernen`"
            title="Entfernen"
            @click="entferne(art)"
          >
            <XMarkIcon class="size-5" />
          </button>
        </div>
        <div
          v-if="weitere.length > 0"
          class="flex flex-wrap items-center gap-x-2.5 gap-y-1"
        >
          <ActionMenu :items="weitere">
            <Button
              color="outline"
              class="flex items-center"
            >
              <PlusIcon class="size-5" />
              <span>Weitere Bedingung</span>
            </Button>
          </ActionMenu>
          <span
            v-if="gezeigte.length === 0"
            class="text-gray-600 dark:text-gray-400"
            >z.B. {{ beispiel }}</span
          >
        </div>
      </template>
      <p
        v-if="error"
        class="mb-0 text-red-700 dark:text-red-400"
        role="alert"
      >
        {{ errorMessage(error, 'Die Empfangenden konnten nicht geladen werden.') }}
      </p>
      <div
        v-else-if="empfaenger"
        class="rounded-xl border border-primary-200 bg-primary-50 px-4 py-3.5 dark:border-primary-800 dark:bg-primary-950"
        role="status"
      >
        <p class="mb-2 font-semibold">
          {{ mehrzahl(empfaenger.personen, 'Person', 'Personen') }},
          {{ mehrzahl(empfaenger.liste.length, 'E-Mail-Adresse', 'E-Mail-Adressen') }}
        </p>
        <div class="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
          <span class="min-w-0 grow basis-60 text-sm text-gray-600 dark:text-gray-400">
            <template v-if="auswahl.gruppe === 'TEILNEHMENDE'"
              >Geschwister bekommen eine gemeinsame E-Mail. Bei Kindern geht sie an die Eltern.</template
            >
            <template v-if="empfaenger.abbestellt > 0">
              {{ mehrzahl(empfaenger.abbestellt, 'Person hat', 'Personen haben') }} Hinweise zum Programm abbestellt.
            </template>
          </span>
          <button
            v-if="empfaenger.liste.length > 0"
            type="button"
            class="font-medium text-primary-700 underline dark:text-primary-400"
            @click="listeOffen = true"
          >
            Liste ansehen
          </button>
        </div>
      </div>
    </div>
    <Dialog
      v-if="listeOffen && empfaenger"
      title="Wer bekommt die E-Mail?"
      :description="`${mehrzahl(empfaenger.personen, 'Person', 'Personen')}, ${mehrzahl(empfaenger.liste.length, 'E-Mail-Adresse', 'E-Mail-Adressen')}`"
      @close="listeOffen = false"
    >
      <EmpfaengerTabelle :liste="empfaenger.liste" />
      <template #aktionen>
        <Button
          color="outline"
          @click="listeOffen = false"
          >Schließen</Button
        >
      </template>
    </Dialog>
  </Card>
</template>
