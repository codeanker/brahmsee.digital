<script setup lang="ts">
import { PencilSquareIcon, PlusIcon, TrashIcon } from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicInputNumber from '@/components/BasicInputs/BasicInputNumber.vue'
import Button from '@/components/UIComponents/Button.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import FormSheet from '@/components/UIComponents/FormSheet.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import Sheet from '@/components/UIComponents/Sheet.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import type { RouterOutput } from '@codeanker/api'
import { flaecheText, gewichtText } from '../Unterbringung/zelte'

const emit = defineEmits<{ close: [] }>()

type Typ = RouterOutput['zelt']['typen'][number]
type Form = { id?: string; verwendet: boolean; name: string; plaetze?: number; flaeche?: number; gewicht?: number }

const { data: typen } = useQuery({ queryKey: ['zelt', 'typen'], queryFn: () => apiClient.zelt.typen.query() })

/** Typ, der gerade bearbeitet wird. Ohne ID ist es ein neuer. */
const form = ref<Form>()
const bearbeiten = (typ?: Typ) => (form.value = typ ? { ...typ } : { name: '', verwendet: false })
const titel = computed(() => (form.value?.id ? 'Zelttyp bearbeiten' : 'Zelttyp anlegen'))
const zurueck = () => (form.value = undefined)

const laedt = [['zelt'], ['unterbringung']]
const { mutate: speichern, isPending } = useSpeichern(
  () => {
    const { id, name, plaetze, flaeche, gewicht } = form.value!
    return apiClient.zelt.typSpeichern.mutate({
      id,
      data: { name, plaetze: plaetze!, flaeche: flaeche ?? 0, gewicht: gewicht ?? 0 },
    })
  },
  { laedt, erfolg: 'Zelttyp gespeichert', fehler: 'Der Zelttyp konnte nicht gespeichert werden.', danach: zurueck }
)
const { mutate: loeschen, isPending: loescht } = useSpeichern(
  () => apiClient.zelt.typRemove.mutate({ id: form.value!.id! }),
  { laedt, erfolg: 'Zelttyp gelöscht', fehler: 'Der Zelttyp konnte nicht gelöscht werden.', danach: zurueck }
)
</script>

<template>
  <FormSheet
    v-if="form"
    :title="titel"
    description="Die Werte gelten für jedes Zelt dieses Typs."
    :saving="isPending"
    @submit="speichern()"
    @close="zurueck()"
  >
    <BasicInput
      v-model="form.name"
      label="Name"
      placeholder="z.B. SG 20"
      :maxlength="50"
      required
    />
    <div class="felder-zeile">
      <BasicInputNumber
        v-model="form.plaetze"
        label="Schlafplätze"
        placeholder="z.B. 10"
        :min="1"
        :max="200"
        required
      />
      <BasicInputNumber
        v-model="form.flaeche"
        label="Fläche in m²"
        placeholder="z.B. 23,7"
        :max-fraction-digits="1"
        :min="0"
        :max="1000"
      />
      <BasicInputNumber
        v-model="form.gewicht"
        label="Gewicht in kg"
        placeholder="z.B. 71"
        :max-fraction-digits="0"
        :min="0"
        :max="5000"
      />
    </div>
    <p
      v-if="form.verwendet"
      class="mb-0 text-slate-600 dark:text-gray-400"
    >
      Eine neue Zahl der Schlafplätze gilt auch für Zelte, die bei künftigen Veranstaltungen schon aufgestellt sind.
    </p>
    <template
      v-if="form.id"
      #aktionen
    >
      <ConfirmDialog
        title="Zelttyp löschen?"
        :description="`${form.name} steht danach nicht mehr zur Auswahl.`"
        action="Löschen"
        @confirm="loeschen()"
      >
        <Button
          color="danger-outline"
          class="mr-auto flex items-center"
          :disabled="form.verwendet || loescht"
          :title="form.verwendet ? 'Von diesem Typ gibt es noch Zelte im Bestand' : undefined"
        >
          <TrashIcon class="size-5" />
          <span>Löschen</span>
        </Button>
      </ConfirmDialog>
    </template>
  </FormSheet>
  <Sheet
    v-else
    :open="true"
    title="Zelttypen"
    description="Schlafplätze, Fläche und Gewicht gelten für jedes Zelt eines Typs."
    @update:open="emit('close')"
  >
    <div class="min-h-0 grow overflow-y-auto px-7 py-2">
      <Loading v-if="!typen" />
      <ul v-else>
        <li
          v-for="typ in typen"
          :key="typ.id"
          class="flex items-center gap-3 border-b border-gray-200 py-3 dark:border-gray-700"
        >
          <div class="grow">
            <b class="block font-semibold">{{ typ.name }}</b>
            <span class="text-slate-600 dark:text-gray-400"
              >{{ typ.plaetze }} Plätze, {{ flaecheText(typ.flaeche) }}, {{ gewichtText(typ.gewicht) }}</span
            >
          </div>
          <button
            type="button"
            class="rounded-md p-2 text-primary-700 hover:bg-primary-50 dark:text-primary-400 dark:hover:bg-gray-800"
            :aria-label="`${typ.name} bearbeiten`"
            @click="bearbeiten(typ)"
          >
            <PencilSquareIcon class="size-5" />
          </button>
        </li>
      </ul>
      <Button
        color="secondary"
        class="mt-5 flex items-center"
        @click="bearbeiten()"
      >
        <PlusIcon class="size-5" />
        <span>Zelttyp anlegen</span>
      </Button>
    </div>
  </Sheet>
</template>
