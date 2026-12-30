<script setup lang="ts">
import { PlusIcon, TrashIcon } from '@heroicons/vue/24/outline'
import { computed, reactive } from 'vue'

import { apiClient } from '@/api'
import Auswahl from '@/components/BasicInputs/Auswahl.vue'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicInputNumber from '@/components/BasicInputs/BasicInputNumber.vue'
import ZahlFeld from '@/components/BasicInputs/ZahlFeld.vue'
import Button from '@/components/UIComponents/Button.vue'
import FormSheet from '@/components/UIComponents/FormSheet.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import { addiere, arten, niemand, offen, personen, vorschlag, type Plan, type Raum, type Zahlen } from './rechnen'

const { plan, raum } = defineProps<{ plan: Plan; raum: Raum }>()
const emit = defineEmits<{ close: [] }>()

const unterkunft = computed(() => plan.unterkuenfte.find(({ raeume }) => raeume.some(({ id }) => id === raum.id)))
const form = reactive({
  name: raum.name,
  plaetze: raum.plaetze as number | undefined,
  reserviertFuer: raum.reserviertFuer ?? '',
  bemerkung: raum.bemerkung ?? '',
  belegungen: raum.belegungen.map(({ unterveranstaltungId, ...zahlen }) => ({ gruppeId: unterveranstaltungId, ...zahlen })),
})
const rest = computed(() => (form.plaetze ?? 0) - personen(addiere(form.belegungen)))
const namen = computed(() => new Map(plan.gruppen.map(({ id, name }) => [id, name])))

const waehlbar = (eigene?: string) =>
  plan.gruppen
    .filter(({ id }) => id === eigene || !form.belegungen.some(({ gruppeId }) => gruppeId === id))
    .map(({ id, name }) => ({ wert: id, text: name }))

/** Schlägt vor, wie viele aus der Gliederung noch in den Raum passen */
function vorgeschlagen(gruppeId: string, vorhanden: Zahlen): Zahlen {
  const gruppe = plan.gruppen.find(({ id }) => id === gruppeId)
  if (!gruppe) return niemand
  const platz = { id: raum.id, plaetze: form.plaetze ?? 0, vorhanden, gesperrt: false }
  return vorschlag([platz], offen(plan, gruppe), true)[raum.id]!
}
function hinzufuegen(gruppeId: string) {
  form.belegungen.push({ gruppeId, ...vorgeschlagen(gruppeId, addiere(form.belegungen)) })
}

const { mutate: speichern, isPending } = useSpeichern(
  () =>
    apiClient.unterbringung.raumPatch.mutate({
      id: raum.id,
      data: {
        name: form.name,
        plaetze: raum.zelt ? undefined : form.plaetze,
        reserviertFuer: form.reserviertFuer || null,
        bemerkung: form.bemerkung || null,
        belegungen: form.belegungen.filter((belegung) => personen(belegung) > 0),
      },
    }),
  {
    laedt: [['unterbringung'], ['anmeldung']],
    erfolg: 'Änderungen gespeichert',
    fehler: 'Der Raum konnte nicht gespeichert werden.',
    danach: () => emit('close'),
  }
)
</script>

<template>
  <FormSheet
    :title="`${unterkunft?.name}, ${raum.name}`"
    :description="raum.zelt ? `${raum.zelt.typ}, gehört: ${raum.zelt.gehoert}` : undefined"
    :saving="isPending"
    @submit="speichern()"
    @close="emit('close')"
  >
    <div class="grid grid-cols-2 gap-3.5">
      <BasicInput
        v-model="form.name"
        label="Bezeichnung"
        :maxlength="100"
        required
      />
      <BasicInputNumber
        v-model="form.plaetze"
        label="Plätze"
        :min="1"
        :max="200"
        :disabled="raum.zelt !== null"
        required
      />
    </div>
    <section aria-labelledby="belegt-von">
      <div class="mb-2 flex items-baseline justify-between gap-3">
        <h3
          id="belegt-von"
          class="mb-0 text-base font-medium"
        >
          Belegt von
        </h3>
        <span
          :class="rest < 0 ? 'font-semibold text-red-700 dark:text-red-400' : 'text-slate-600 dark:text-gray-400'"
          aria-live="polite"
          >{{ rest < 0 ? `${-rest} zu viel` : rest === 0 ? 'voll' : `${rest} frei` }}</span
        >
      </div>
      <ul v-if="form.belegungen.length > 0">
        <li
          v-for="(belegung, i) in form.belegungen"
          :key="belegung.gruppeId"
          class="border-t border-gray-200 py-3 dark:border-gray-700"
        >
          <div class="mb-2 flex items-center gap-2">
            <Auswahl
              class="grow"
              :label="`Gliederung ${i + 1}`"
              :wert="belegung.gruppeId"
              :optionen="waehlbar(belegung.gruppeId)"
              @waehlen="(id) => (belegung.gruppeId = id)"
            />
            <button
              type="button"
              class="shrink-0 rounded-md p-1.5 text-slate-600 hover:text-red-700 dark:text-gray-400"
              :aria-label="`${namen.get(belegung.gruppeId)} aus dem Raum nehmen`"
              title="Aus dem Raum nehmen"
              @click="form.belegungen.splice(i, 1)"
            >
              <TrashIcon class="size-5" />
            </button>
          </div>
          <div class="flex flex-wrap gap-x-5 gap-y-2">
            <span
              v-for="{ art, name } in arten"
              :key="art"
              class="flex items-center gap-2"
            >
              <ZahlFeld
                v-model="belegung[art]"
                :label="`${namen.get(belegung.gruppeId)}, ${name}`"
                sofort
              />
              {{ name }}
            </span>
          </div>
        </li>
      </ul>
      <div class="flex items-center gap-2 border-t border-gray-200 pt-3 dark:border-gray-700">
        <PlusIcon
          class="size-5 shrink-0 text-slate-600 dark:text-gray-400"
          aria-hidden="true"
        />
        <!-- Der Schlüssel leert die Auswahl, nachdem eine Gliederung dazugekommen ist -->
        <Auswahl
          :key="form.belegungen.length"
          label="Gliederung hinzufügen"
          platzhalter="Gliederung hinzufügen"
          :optionen="waehlbar()"
          @waehlen="hinzufuegen"
        />
      </div>
    </section>
    <div class="kurzes-feld">
      <BasicInput
        v-model="form.reserviertFuer"
        label="Reserviert für"
        placeholder="z.B. Sanität"
        :maxlength="200"
      />
      <p class="mb-0 mt-1.5 text-sm text-slate-600 dark:text-gray-400">
        Reservierte Räume zählen nicht als frei und werden beim Verteilen nicht vorgeschlagen.
      </p>
    </div>
    <BasicInput
      v-model="form.bemerkung"
      label="Bemerkung"
      placeholder="z.B. Familienzimmer"
      :maxlength="200"
    />
    <template #aktionen>
      <Button
        v-if="form.belegungen.length > 0"
        color="danger-outline"
        class="mr-auto"
        @click="form.belegungen = []"
        >Raum leeren</Button
      >
    </template>
  </FormSheet>
</template>
