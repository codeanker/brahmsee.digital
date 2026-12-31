<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'

import { apiClient } from '@/api'
import BasicDatepicker from '@/components/BasicInputs/BasicDatepicker.vue'
import BasicEditor from '@/components/BasicInputs/BasicEditor.vue'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import GeldFeld from '@/components/BasicInputs/GeldFeld.vue'
import BasicInputNumber from '@/components/BasicInputs/BasicInputNumber.vue'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import { mappingOptions } from '@/components/Table/filterOptions'
import { VeranstaltungArtMapping } from '@codeanker/api'
import { dayjs } from '@codeanker/helpers'
import { toTag, type VeranstaltungForm } from './veranstaltungForm'

type Gruppe = 'name' | 'art' | 'hostname' | 'zeitraum' | 'aufbau' | 'ort' | 'beschreibung' | 'anmeldung'

const props = defineProps<{
  /** Felder in der Reihenfolge, in der sie erscheinen */
  gruppen: Gruppe[]
  /** Zahl der bestätigten Personen, steht unter den Plätzen */
  bestaetigt?: number
}>()

/** Zusammengehörige Daten fangen in einer neuen Zeile an */
const zeilen = computed(() =>
  props.gruppen.reduce<Gruppe[][]>((alle, gruppe) => {
    if (alle.length === 0 || gruppe === 'zeitraum' || gruppe === 'anmeldung') return [...alle, [gruppe]]
    return [...alle.slice(0, -1), [...(alle.at(-1) ?? []), gruppe]]
  }, [])
)

const form = defineModel<VeranstaltungForm>({ required: true })

const { data: orte } = useQuery({ queryKey: ['ort', 'list'], queryFn: () => apiClient.ort.list.query() })
const { data: hostnames } = useQuery({
  queryKey: ['system', 'hostnames'],
  queryFn: () => apiClient.system.hostnamesGet.query({}),
})

type Datum = 'beginn' | 'ende' | 'aufbauBeginn' | 'meldebeginn' | 'meldeschluss'

function setDatum(feld: Datum, value: Date | null) {
  // Den Aufbau gibt es nicht immer. `null` löscht den gespeicherten Tag.
  if (!value && feld === 'aufbauBeginn') form.value[feld] = null
  else if (!value) form.value[feld] = undefined
  else if (feld === 'meldebeginn') form.value[feld] = dayjs(value).startOf('day').toDate()
  // Am Tag des Meldeschlusses kann man sich noch anmelden
  else if (feld === 'meldeschluss') form.value[feld] = dayjs(value).endOf('day').toDate()
  else form.value[feld] = toTag(value)
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <div
      v-for="(zeile, i) in zeilen"
      :key="i"
      class="felder-zeile"
    >
      <template
        v-for="gruppe in zeile"
        :key="gruppe"
      >
        <BasicInput
          v-if="gruppe === 'name'"
          v-model="form.name"
          class="ganze-zeile"
          required
          label="Name"
          placeholder="z.B. Landeskindertreffen 2028"
        />

        <template v-else-if="gruppe === 'art'">
          <BasicSelect
            v-model="form.art"
            required
            label="Art"
            breite="lang"
            hinweis="Danach lässt sich die Übersicht filtern"
            :options="mappingOptions(VeranstaltungArtMapping)"
          />
          <BasicInput
            v-model="form.zielgruppe"
            label="Zielgruppe"
            placeholder="z.B. 6 bis 13 Jahre"
          />
        </template>

        <BasicSelect
          v-else-if="gruppe === 'hostname'"
          v-model="form.hostnameId"
          required
          label="Hostname"
          breite="lang"
          hinweis="Unter dieser Adresse stehen Marketingseiten und Programm."
          :options="(hostnames ?? []).map(({ id, hostname }) => ({ label: hostname, value: id }))"
        />

        <template v-else-if="gruppe === 'zeitraum'">
          <BasicDatepicker
            :model-value="form.beginn"
            required
            label="Beginn"
            placeholder="TT.MM.JJJJ"
            :enable-time-picker="false"
            @update:model-value="(value: any) => setDatum('beginn', value)"
          />
          <BasicDatepicker
            :model-value="form.ende"
            required
            label="Ende"
            placeholder="TT.MM.JJJJ"
            :enable-time-picker="false"
            @update:model-value="(value: any) => setDatum('ende', value)"
          />
        </template>

        <div
          v-else-if="gruppe === 'aufbau'"
          class="ganze-zeile"
        >
          <BasicDatepicker
            :model-value="form.aufbauBeginn"
            label="Aufbau ab"
            placeholder="TT.MM.JJJJ"
            :enable-time-picker="false"
            @update:model-value="(value: any) => setDatum('aufbauBeginn', value)"
          />
          <p class="mb-0 mt-1.5 text-sm text-gray-600 dark:text-gray-400">
            Ab diesem Tag kann die Crew übernachten und mitessen. Ohne eigenen Aufbau bleibt das Feld leer.
          </p>
        </div>

        <BasicSelect
          v-else-if="gruppe === 'ort'"
          v-model="form.ortId"
          breite="voll"
          required
          label="Ort"
          :options="(orte ?? []).map(({ id, name }) => ({ label: name, value: id }))"
        />

        <BasicEditor
          v-else-if="gruppe === 'beschreibung'"
          v-model="form.beschreibung"
          class="ganze-zeile"
          label="Beschreibung"
          compact
        />

        <template v-else-if="gruppe === 'anmeldung'">
          <BasicDatepicker
            :model-value="form.meldebeginn"
            required
            label="Meldebeginn"
            placeholder="TT.MM.JJJJ"
            :enable-time-picker="false"
            @update:model-value="(value: any) => setDatum('meldebeginn', value)"
          />
          <BasicDatepicker
            :model-value="form.meldeschluss"
            required
            label="Meldeschluss"
            placeholder="TT.MM.JJJJ"
            :enable-time-picker="false"
            @update:model-value="(value: any) => setDatum('meldeschluss', value)"
          />
          <BasicInputNumber
            v-model="form.maxTeilnehmende"
            required
            label="Plätze"
            placeholder="0"
            :hinweis="bestaetigt === undefined ? undefined : `${bestaetigt} bestätigt`"
            :min="0"
          />
          <GeldFeld
            v-model="form.teilnahmegebuehr"
            required
            label="Teilnahmegebühr"
          />
        </template>
      </template>
    </div>
  </div>
</template>
