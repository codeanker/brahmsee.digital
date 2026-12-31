<script setup lang="ts">
import { Bars2Icon, PlusIcon, TrashIcon } from '@heroicons/vue/24/outline'
import { ref } from 'vue'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import Button from '@/components/UIComponents/Button.vue'
import FormDialog from '@/components/UIComponents/FormDialog.vue'
import { useSortable } from '@/composables/useSortable'
import { useSpeichern } from '@/composables/useSpeichern'
import type { Crew } from './rechnen'
import { crewLaedt, useCrew } from './useCrew'

/** Aufgaben anlegen, benennen und ordnen. In dieser Reihenfolge stehen sie in der Planung. */
const { crew } = defineProps<{ crew: Crew }>()
const emit = defineEmits<{ close: [] }>()
const { veranstaltungId } = useCrew()

let zaehler = 0
const aufgaben = ref(
  crew.aufgaben.map(({ id, name, beschreibung }) => ({ key: zaehler++, id: id as string | undefined, name, beschreibung: beschreibung ?? '' }))
)
const { grip, row } = useSortable(aufgaben)

const { mutate: speichern, isPending } = useSpeichern(
  () =>
    apiClient.crew.aufgaben.mutate({
      veranstaltungId: veranstaltungId.value!,
      aufgaben: aufgaben.value.map(({ id, name, beschreibung }) => ({ id, name, beschreibung })),
    }),
  {
    laedt: crewLaedt,
    erfolg: 'Aufgaben gespeichert',
    fehler: 'Die Aufgaben konnten nicht gespeichert werden.',
    danach: () => emit('close'),
  }
)
const personen = (id: string | undefined) => crew.personen.filter(({ aufgabeId }) => id && aufgabeId === id).length
</script>

<template>
  <FormDialog
    breit
    title="Aufgaben"
    description="Nach ihnen ist die Crew in der Planung sortiert."
    :saving="isPending"
    @submit="speichern()"
    @close="emit('close')"
  >
    <div
      class="-mb-3 hidden grid-cols-[110px_minmax(0,1fr)] gap-2.5 pl-[45px] font-medium sm:grid"
      aria-hidden="true"
    >
      <span>Kürzel <span class="text-danger-600">*</span></span>
      <span>Beschreibung</span>
    </div>
    <ul class="flex flex-col gap-3">
      <li
        v-for="(aufgabe, i) in aufgaben"
        :key="aufgabe.key"
        v-bind="row(i)"
        class="rounded-xl border border-gray-200 p-3 dark:border-gray-700"
      >
        <div class="flex items-end gap-2">
          <button
            type="button"
            class="mb-2.5 shrink-0 cursor-grab rounded-md p-0.5 text-slate-600 focus-visible:ring-2 focus-visible:ring-primary-700 dark:text-gray-400"
            :aria-label="`${aufgabe.name || 'Neue Aufgabe'} verschieben, mit den Pfeiltasten nach oben oder unten`"
            v-bind="grip(i)"
          >
            <Bars2Icon class="size-5" />
          </button>
          <div class="sm:[&_label]:sr-only grid grow grid-cols-[110px_minmax(0,1fr)] gap-2.5">
            <BasicInput
              v-model="aufgabe.name"
              label="Kürzel"
              :maxlength="50"
              required
            />
            <BasicInput
              v-model="aufgabe.beschreibung"
              label="Beschreibung"
              :maxlength="200"
            />
          </div>
          <button
            type="button"
            class="mb-2 shrink-0 rounded-md p-1.5 text-slate-600 hover:text-red-700 focus-visible:ring-2 focus-visible:ring-primary-700 dark:text-gray-400"
            :aria-label="`${aufgabe.name || 'Neue Aufgabe'} löschen`"
            title="Löschen"
            @click="aufgaben.splice(i, 1)"
          >
            <TrashIcon class="size-5" />
          </button>
        </div>
        <p
          v-if="personen(aufgabe.id) > 0"
          class="mb-0 ml-8 mt-1.5 text-sm text-slate-600 dark:text-gray-400"
        >
          {{ personen(aufgabe.id) }} {{ personen(aufgabe.id) === 1 ? 'Person' : 'Personen' }}. Beim Löschen haben sie keine Aufgabe mehr.
        </p>
      </li>
    </ul>
    <Button
      color="secondary"
      class="flex items-center self-start"
      @click="aufgaben.push({ key: zaehler++, id: undefined, name: '', beschreibung: '' })"
    >
      <PlusIcon class="size-5" />
      <span>Aufgabe hinzufügen</span>
    </Button>
  </FormDialog>
</template>
