<script setup lang="ts">
import { TrashIcon } from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'
import { computed, ref, watch } from 'vue'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicInputNumber from '@/components/BasicInputs/BasicInputNumber.vue'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import BasicTextArea from '@/components/BasicInputs/BasicTextArea.vue'
import BasicTypeahead from '@/components/BasicInputs/BasicTypeahead.vue'
import Button from '@/components/UIComponents/Button.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import DatenListe from '@/components/UIComponents/DatenListe.vue'
import FormSheet from '@/components/UIComponents/FormSheet.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import NurAnsehen from '@/components/UIComponents/NurAnsehen.vue'
import { darfPlattform } from '@/composables/useRechte'
import { useSpeichern } from '@/composables/useSpeichern'
import { mehrzahl } from '@/helpers/mehrzahl'
import { flaecheText, gewichtText } from '../Unterbringung/zelte'

/** Ohne ID kommen neue Zelte in den Bestand */
const { zeltId } = defineProps<{ zeltId?: string }>()
const emit = defineEmits<{ close: [] }>()

type Besitzer = { id: string | null; name: string }
const landesverband: Besitzer = { id: null, name: 'Landesverband' }
const zustaende = [
  { value: 'EINSATZBEREIT', label: 'Einsatzbereit', dotClass: 'bg-green-600' },
  { value: 'DEFEKT', label: 'Defekt', dotClass: 'bg-red-600' },
]

const bearbeitbar = darfPlattform('stammdaten.bearbeiten')
const { data: typen } = useQuery({ queryKey: ['zelt', 'typen'], queryFn: () => apiClient.zelt.typen.query() })
const { data: zelt, error } = useQuery({
  queryKey: ['zelt', 'get', zeltId],
  queryFn: () => apiClient.zelt.get.query({ id: zeltId! }),
  enabled: zeltId !== undefined,
})

const leer = () => ({
  gehoert: landesverband,
  zelttypId: undefined as string | undefined,
  anzahl: 1,
  baujahr: undefined as number | undefined,
  zustand: 'EINSATZBEREIT' as 'EINSATZBEREIT' | 'DEFEKT',
  mangel: '',
  lagerort: '',
  ansprechperson: '',
  bemerkung: '',
})
const form = ref<ReturnType<typeof leer> | undefined>(zeltId ? undefined : leer())
watch(
  zelt,
  (zelt) => {
    if (!zelt || form.value) return
    form.value = {
      gehoert: zelt.gliederung ? { ...zelt.gliederung } : landesverband,
      zelttypId: zelt.zelttypId,
      anzahl: zelt.anzahl,
      baujahr: zelt.baujahr ?? undefined,
      zustand: zelt.zustand,
      mangel: zelt.mangel ?? '',
      lagerort: zelt.lagerort ?? '',
      ansprechperson: zelt.ansprechperson ?? '',
      bemerkung: zelt.bemerkung ?? '',
    }
  },
  { immediate: true }
)

const typ = computed(() => typen.value?.find(({ id }) => id === form.value?.zelttypId))
const werte = computed(() => {
  if (!typ.value) return []
  const { plaetze, flaeche, gewicht } = typ.value
  return [
    { name: 'Schlafplätze je Zelt', wert: String(plaetze) },
    { name: 'Fläche je Zelt', wert: flaecheText(flaeche) },
    { name: 'Gewicht je Zelt', wert: gewichtText(gewicht) },
  ]
})
const einsaetze = computed(() =>
  (zelt.value?.einsaetze ?? []).map(({ anzahl, veranstaltung }) => ({
    name: veranstaltung.name,
    wert: `${anzahl} von ${zelt.value!.anzahl}`,
  }))
)
const titel = computed(() => {
  if (!zeltId) return 'Zelt hinzufügen'
  if (!zelt.value) return 'Zelt'
  const { zelttyp, gliederung } = zelt.value
  return gliederung ? `${zelttyp.name}, ${gliederung.name}` : `${zelttyp.name} vom Landesverband`
})

async function besitzer(name: string): Promise<Besitzer[]> {
  const gliederungen = await apiClient.gliederung.publicList.query({
    filter: { name },
    orderBy: [],
    pagination: { take: 100, skip: 0 },
  })
  const passt = landesverband.name.toLowerCase().includes(name.trim().toLowerCase())
  return [...(passt ? [landesverband] : []), ...gliederungen]
}

const { mutate: speichern, isPending } = useSpeichern(
  () => {
    const { gehoert, zelttypId, baujahr, ...rest } = form.value!
    return apiClient.zelt.speichern.mutate({
      id: zeltId,
      data: { ...rest, gliederungId: gehoert.id, zelttypId: zelttypId!, baujahr: baujahr ?? null },
    })
  },
  {
    laedt: [['zelt'], ['unterbringung']],
    erfolg: zeltId ? 'Änderungen gespeichert' : 'Zelt hinzugefügt',
    fehler: 'Die Zelte konnten nicht gespeichert werden.',
    danach: () => emit('close'),
  }
)
const { mutate: loeschen, isPending: loescht } = useSpeichern(() => apiClient.zelt.remove.mutate({ id: zeltId! }), {
  laedt: [['zelt', 'table'], ['zelt', 'zahlen'], ['zelt', 'typen'], ['zelt', 'einsaetze']],
  erfolg: 'Zelte aus dem Bestand gelöscht',
  fehler: 'Die Zelte konnten nicht gelöscht werden.',
  danach: () => emit('close'),
})
</script>

<template>
  <FormSheet
    :title="titel"
    :description="zelt && mehrzahl(zelt.anzahl, 'Zelt', 'Zelte')"
    :saving="isPending"
    :disabled="!form || !bearbeitbar"
    @submit="speichern()"
    @close="emit('close')"
  >
    <NurAnsehen
      v-if="form"
      :gesperrt="!bearbeitbar"
    >
      <div class="flex flex-col gap-5">
        <div class="grid gap-x-3.5 gap-y-5 sm:grid-cols-2">
          <BasicTypeahead
            v-model="form.gehoert"
            :query="besitzer"
            :input-formatter="(result) => result?.name"
            :result-formatter="(result) => result.name"
            strict
            label="Gehört"
            placeholder="Name eingeben"
            required
          />
          <BasicSelect
            v-model="form.zelttypId"
            label="Zelttyp"
            :options="(typen ?? []).map(({ id, name }) => ({ value: id, label: name }))"
            :disabled="!bearbeitbar"
            required
          />
          <BasicInputNumber
            v-model="form.anzahl"
            label="Anzahl"
            :min="1"
            :max="1000"
            required
          />
          <BasicInputNumber
            v-model="form.baujahr"
            label="Baujahr"
            placeholder="z.B. 2014"
            :use-grouping="false"
            :min="1950"
            :max="2100"
          />
        </div>
        <div v-if="typ">
          <DatenListe :daten="werte" />
          <p class="mb-0 mt-1.5 text-sm text-slate-600 dark:text-gray-400">Diese Werte kommen aus dem Zelttyp.</p>
        </div>
        <BasicSelect
          v-model="form.zustand"
          label="Zustand"
          :options="zustaende"
          :disabled="!bearbeitbar"
        />
        <BasicInput
          v-if="form.zustand === 'DEFEKT'"
          v-model="form.mangel"
          label="Was ist kaputt?"
          placeholder="z.B. Stange gebrochen"
          :maxlength="100"
        />
        <div class="grid gap-x-3.5 gap-y-5 sm:grid-cols-2">
          <BasicInput
            v-model="form.lagerort"
            label="Lagerort"
            placeholder="z.B. Vereinsheim"
            :maxlength="200"
          />
          <BasicInput
            v-model="form.ansprechperson"
            label="Ansprechperson"
            placeholder="Wer gibt die Zelte heraus?"
            :maxlength="200"
          />
        </div>
        <BasicTextArea
          v-model="form.bemerkung"
          label="Bemerkung"
          placeholder="z.B. was beim Abholen zu beachten ist"
          :maxlength="1000"
          :rows="2"
        />
        <section v-if="einsaetze.length > 0">
          <h3 class="mb-2 text-base font-semibold">Einsätze</h3>
          <DatenListe :daten="einsaetze" />
        </section>
      </div>
    </NurAnsehen>
    <p
      v-else-if="error"
      class="mb-0"
    >
      Diese Zelte gibt es nicht mehr.
    </p>
    <Loading v-else />

    <template
      v-if="zelt && bearbeitbar"
      #aktionen
    >
      <ConfirmDialog
        title="Zelte aus dem Bestand löschen?"
        description="Sie stehen danach bei keiner Veranstaltung mehr zur Auswahl. Bei früheren Veranstaltungen fehlen sie in der Aufstellung."
        action="Löschen"
        @confirm="loeschen()"
      >
        <Button
          color="danger-outline"
          class="mr-auto flex items-center"
          :disabled="loescht"
        >
          <TrashIcon class="size-5" />
          <span>Löschen</span>
        </Button>
      </ConfirmDialog>
    </template>
  </FormSheet>
</template>
