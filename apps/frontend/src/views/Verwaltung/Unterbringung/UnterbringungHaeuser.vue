<script setup lang="ts">
import { ArchiveBoxIcon, EllipsisHorizontalIcon, PlusIcon } from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'
import { computed, reactive, ref } from 'vue'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicInputNumber from '@/components/BasicInputs/BasicInputNumber.vue'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import ActionMenu from '@/components/UIComponents/ActionMenu.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import DatenListe from '@/components/UIComponents/DatenListe.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import { mehrzahl } from '@/helpers/mehrzahl'
import { RaumArtMapping, type RaumArt } from '@codeanker/api'
import { ValidateForm } from '@codeanker/validation'
import { raumgruppen, summen, type Unterkunft } from './rechnen'
import UnterkunftDialog from './UnterkunftDialog.vue'
import { useUnterbringung } from './useUnterbringung'
import { flaecheText, gewichtText, zelteSumme } from './zelte'
import ZelteAuswahl from './ZelteAuswahl.vue'

const { plan, veranstaltung, veranstaltungId, bearbeitbar } = useUnterbringung()

const { data: zelte } = useQuery({
  queryKey: ['unterbringung', 'zelte', veranstaltungId],
  queryFn: () => apiClient.unterbringung.zelte.query({ veranstaltungId: veranstaltungId.value! }),
  enabled: computed(() => !!veranstaltungId.value),
})
const eingeplant = computed(() => (zelte.value ?? []).filter(({ eingeplant }) => eingeplant > 0))
const zeltListe = computed(() => {
  const typen = new Map<string, { anzahl: number; plaetze: number }>()
  for (const { typ, plaetze, eingeplant: anzahl } of eingeplant.value) {
    const bisher = typen.get(typ) ?? { anzahl: 0, plaetze: 0 }
    typen.set(typ, { anzahl: bisher.anzahl + anzahl, plaetze: bisher.plaetze + anzahl * plaetze })
  }
  const { flaeche, gewicht } = zelteSumme(eingeplant.value.map((zelt) => ({ ...zelt, anzahl: zelt.eingeplant })))
  return [
    ...Array.from(typen, ([typ, { anzahl, plaetze }]) => ({ name: `${anzahl} × ${typ}`, wert: `${plaetze} Plätze` })),
    { name: 'Fläche', wert: flaecheText(flaeche) },
    { name: 'Gewicht', wert: gewichtText(gewicht) },
  ]
})
/** Eingeplante Zelte, die noch auf keinem Platz stehen */
const ohnePlatz = computed(() => eingeplant.value.filter((zelt) => zelt.aufgestellt < zelt.eingeplant))

const waehltZelte = ref(false)
const bearbeitet = ref<Unterkunft>()
const loescht = ref<Unterkunft>()
const { mutate: loeschen } = useSpeichern(
  (id: string) => apiClient.unterbringung.unterkunftRemove.mutate({ id }),
  {
    laedt: [['unterbringung'], ['anmeldung']],
    erfolg: 'Ort gelöscht',
    fehler: 'Der Ort konnte nicht gelöscht werden.',
  }
)
const menue = (unterkunft: Unterkunft) => [
  { name: 'Bearbeiten', onSelect: () => (bearbeitet.value = unterkunft) },
  { name: 'Löschen', danger: true, onSelect: () => (loescht.value = unterkunft) },
]

const raumArten = (Object.keys(RaumArtMapping) as RaumArt[]).filter((art): art is Exclude<RaumArt, 'ZELT'> => art !== 'ZELT')
type Form = { unterkunftId?: string; bezeichnung: string; art: string; anzahl?: number; plaetze?: number }
const form = reactive<Form>({ bezeichnung: '', art: 'ZIMMER', anzahl: 1, plaetze: 4 })
const orte = computed(() => (plan.value?.unterkuenfte ?? []).map(({ id, name }) => ({ value: id, label: name })))
const artOptionen = computed(() => [
  ...raumArten.map((art) => ({ value: art as string, label: RaumArtMapping[art].human })),
  ...ohnePlatz.value.map(({ id, typ, gehoert, eingeplant, aufgestellt }) => ({
    value: id,
    label: `Zelt ${typ}, ${gehoert}`,
    description: `${eingeplant - aufgestellt} noch ohne Platz`,
  })),
])
const zelt = computed(() => ohnePlatz.value.find(({ id }) => id === form.art))

const { mutate: hinzufuegen, isPending: fuegtHinzu } = useSpeichern(
  async () => {
    const { unterkunftId, bezeichnung, art, anzahl, plaetze } = form
    if (zelt.value) {
      const zeltbestandId = zelt.value.id
      return apiClient.unterbringung.zelteAufstellen.mutate({ unterkunftId: unterkunftId!, zeltbestandId, anzahl: anzahl! })
    }
    return apiClient.unterbringung.raeumeCreate.mutate({
      unterkunftId: unterkunftId!,
      bezeichnung,
      art: raumArten.find((name) => name === art)!,
      anzahl: anzahl!,
      plaetze: plaetze!,
    })
  },
  {
    laedt: [['unterbringung']],
    erfolg: () => mehrzahl(form.anzahl!, 'Raum hinzugefügt', 'Räume hinzugefügt'),
    fehler: 'Die Räume konnten nicht hinzugefügt werden.',
    danach: () => {
      form.bezeichnung = ''
      form.anzahl = 1
      form.art = raumArten.find((name) => name === form.art) ?? 'ZIMMER'
    },
  }
)
const unvollstaendig = computed(() => !form.anzahl || (!zelt.value && (!form.plaetze || !form.bezeichnung.trim())))
function absenden() {
  if (form.unterkunftId) hinzufuegen()
  else toast.error('Wähle zuerst den Ort aus.')
}
</script>

<template>
  <div
    v-if="plan"
    class="grid grid-cols-1 items-start gap-5 xl:grid-cols-seitenspalte"
  >
    <p
      v-if="plan.unterkuenfte.length === 0"
      class="mb-0"
    >
      Noch keine Unterkünfte. Lege zuerst einen Ort an, z.B. ein Haus oder einen Zeltplatz, und füge danach die Räume hinzu.
    </p>
    <div
      v-else
      class="min-w-0"
    >
      <table class="w-full">
        <thead>
          <tr class="border-b-2 border-slate-300 text-left dark:border-gray-700 [&>th]:px-2.5 [&>th]:py-3.5 [&>th]:font-semibold">
            <th
              scope="col"
              class="w-[28%] max-md:w-[45%]"
            >
              Bezeichnung
            </th>
            <th
              scope="col"
              class="w-[18%]"
            >
              Art
            </th>
            <th
              scope="col"
              class="w-[22%]"
            >
              <span class="max-md:hidden">Plätze je Einheit</span><span class="md:hidden">Plätze</span>
            </th>
            <th
              scope="col"
              class="max-md:hidden"
            >
              Kommt von
            </th>
          </tr>
        </thead>
        <tbody
          v-for="unterkunft in plan.unterkuenfte"
          :key="unterkunft.id"
        >
          <tr>
            <th
              colspan="4"
              scope="rowgroup"
              class="px-2.5 pb-1.5 pt-3.5 text-left"
            >
              <span class="flex items-center justify-between gap-3">
                <span class="min-w-0">
                  <b class="mr-3.5 text-base font-semibold">{{ unterkunft.name }}</b>
                  <span class="font-normal text-slate-600 dark:text-gray-400">{{
                    mehrzahl(summen(unterkunft).plaetze, 'Platz', 'Plätze')
                  }}</span>
                </span>
                <ActionMenu
                  v-if="bearbeitbar"
                  :items="menue(unterkunft)"
                >
                  <button
                    type="button"
                    class="rounded-md p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700"
                    :aria-label="`Aktionen für ${unterkunft.name}`"
                  >
                    <EllipsisHorizontalIcon class="size-5" />
                  </button>
                </ActionMenu>
              </span>
            </th>
          </tr>
          <tr
            v-for="{ schluessel, namen, art, zelttyp, plaetze, gehoert } in raumgruppen(unterkunft)"
            :key="schluessel"
            class="odd:bg-slate-50 dark:odd:bg-slate-800 [&>td]:px-2.5 [&>td]:py-1.5"
          >
            <td>{{ namen }}</td>
            <td>{{ zelttyp ?? RaumArtMapping[art].human }}</td>
            <td>{{ plaetze }}</td>
            <td class="max-md:hidden">{{ gehoert || (plan.ort ?? '') }}</td>
          </tr>
          <tr v-if="unterkunft.raeume.length === 0">
            <td
              colspan="4"
              class="px-2.5 py-1.5 text-slate-600 dark:text-gray-400"
            >
              Noch keine Räume
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="flex flex-col gap-5">
      <Card
        title="Zelte aus dem Bestand"
        description="Die Werte je Zelt kommen aus dem gemeinsamen Zeltbestand."
      >
        <DatenListe
          v-if="eingeplant.length > 0"
          :daten="zeltListe"
        />
        <p
          v-else
          class="mb-0"
        >
          Noch keine Zelte eingeplant.
        </p>
        <Button
          v-if="bearbeitbar"
          full
          class="mt-3.5 flex items-center"
          :disabled="!zelte"
          @click="waehltZelte = true"
        >
          <ArchiveBoxIcon class="size-[18px]" />
          <span>Zelte auswählen</span>
        </Button>
      </Card>

      <Card
        v-if="bearbeitbar && plan.unterkuenfte.length > 0"
        title="Zimmer oder Hütte hinzufügen"
      >
        <ValidateForm
          class="flex flex-col gap-4"
          @submit="absenden()"
        >
          <BasicSelect
            v-model="form.unterkunftId"
            label="Ort"
            breite="lang"
            :options="orte"
          />
          <BasicInput
            v-if="!zelt"
            v-model="form.bezeichnung"
            label="Bezeichnung"
            placeholder="z.B. Zimmer 1"
            :maxlength="100"
          />
          <BasicSelect
            v-model="form.art"
            label="Art"
            breite="lang"
            :options="artOptionen"
          />
          <div class="felder-zeile">
            <BasicInputNumber
              v-model="form.anzahl"
              label="Anzahl"
              :min="1"
              :max="zelt ? zelt.eingeplant - zelt.aufgestellt : 100"
            />
            <BasicInputNumber
              v-if="!zelt"
              v-model="form.plaetze"
              label="Plätze je Einheit"
              breite="betrag"
              :min="1"
              :max="200"
            />
          </div>
          <Button
            type="submit"
            full
            class="flex items-center"
            :disabled="fuegtHinzu || unvollstaendig"
          >
            <PlusIcon class="size-[18px]" />
            <span>Hinzufügen</span>
          </Button>
        </ValidateForm>
      </Card>
    </div>

    <UnterkunftDialog
      v-if="bearbeitet && veranstaltungId"
      :key="bearbeitet.id"
      :veranstaltung-id="veranstaltungId"
      :unterkunft="bearbeitet"
      @close="bearbeitet = undefined"
    />
    <ConfirmDialog
      :open="loescht !== undefined"
      :title="`${loescht?.name} löschen?`"
      description="Alle Räume an diesem Ort werden gelöscht. Wer dort eingeteilt ist, muss danach neu verteilt werden."
      action="Löschen"
      @update:open="(offen) => !offen && (loescht = undefined)"
      @confirm="loescht && loeschen(loescht.id)"
    />
    <ZelteAuswahl
      v-if="waehltZelte && zelte && veranstaltung"
      :zelte="zelte"
      :veranstaltung="veranstaltung"
      @close="waehltZelte = false"
    />
  </div>
</template>
