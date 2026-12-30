<script setup lang="ts">
import { CheckIcon, TrashIcon } from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'

import { apiClient } from '@/api'
import BasicEditor from '@/components/BasicInputs/BasicEditor.vue'
import BasicFormGroup from '@/components/BasicInputs/components/BasicFormGroup.vue'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import Button from '@/components/UIComponents/Button.vue'
import type { RouterInput, RouterOutput } from '@codeanker/api'
import { dayjs } from '@codeanker/helpers'
import { ValidateForm } from '@codeanker/validation'

export type Programmpunkt = RouterOutput['program']['list'][number]

const props = defineProps<{
  punkt?: Programmpunkt
  /** Tage der Veranstaltung als JJJJ-MM-TT */
  tage: string[]
  saving?: boolean
}>()

const emit = defineEmits<{ save: [data: RouterInput['program']['create']['data']]; remove: [] }>()

const tagVon = (date: Date) => dayjs(date).format('YYYY-MM-DD')
const zeitVon = (date: Date) => dayjs(date).format('HH:mm')

const form = ref({
  name: props.punkt?.name ?? '',
  tag: props.punkt ? tagVon(props.punkt.startingAt) : props.tage[0],
  beginn: props.punkt ? zeitVon(props.punkt.startingAt) : '10:00',
  ende: props.punkt ? zeitVon(props.punkt.endingAt) : '11:00',
  location: props.punkt?.location ?? '',
  responsible: props.punkt?.responsible ?? '',
  description: props.punkt?.description ?? '',
})

// Ein Punkt außerhalb des Zeitraums behält seinen Tag, z.B. der Aufbau am Vortag
const tagOptionen = computed(() =>
  [...new Set([...props.tage, ...(form.value.tag ? [form.value.tag] : [])])]
    .sort()
    .map((tag) => ({ value: tag, label: dayjs(tag).format('dddd, D. MMMM') }))
)

const { data: orte } = useQuery({
  queryKey: ['program', 'orte'],
  queryFn: () => apiClient.program.searchLocation.query(''),
})
const { data: verantwortliche } = useQuery({
  queryKey: ['program', 'verantwortliche'],
  queryFn: () => apiClient.program.searchResponsibles.query(''),
})

const nachMitternacht = computed(() => form.value.ende < form.value.beginn)

function submit() {
  const { tag, beginn, ende, ...angaben } = form.value
  const endingAt = dayjs(`${tag}T${ende}`).add(nachMitternacht.value ? 1 : 0, 'day')
  emit('save', { ...angaben, startingAt: dayjs(`${tag}T${beginn}`).toDate(), endingAt: endingAt.toDate() })
}
</script>

<template>
  <ValidateForm @submit="submit">
    <div class="flex flex-col gap-4 px-5 pb-5">
      <BasicInput
        v-model="form.name"
        label="Titel"
        placeholder="z.B. Floßbau"
        required
      />
      <BasicSelect
        v-model="form.tag"
        label="Tag"
        :options="tagOptionen"
        required
      />
      <div>
        <div class="grid grid-cols-2 gap-3.5">
          <BasicFormGroup
            v-for="{ feld, label } in [
              { feld: 'beginn', label: 'Beginn' },
              { feld: 'ende', label: 'Ende' },
            ] as const"
            :id="`programm-${feld}`"
            :key="feld"
            :label="label"
            required
          >
            <input
              :id="`programm-${feld}`"
              v-model="form[feld]"
              type="time"
              class="input-style [&::-webkit-calendar-picker-indicator]:hidden"
              required
            />
          </BasicFormGroup>
        </div>
        <p
          v-if="nachMitternacht"
          class="mb-0 mt-1.5 text-sm text-gray-500 dark:text-gray-400"
        >
          Endet am nächsten Tag
        </p>
      </div>
      <BasicFormGroup
        id="programm-ort"
        label="Ort"
        required
      >
        <input
          id="programm-ort"
          v-model="form.location"
          type="text"
          list="programm-orte"
          autocomplete="off"
          required
        />
        <datalist id="programm-orte">
          <option
            v-for="ort in orte"
            :key="ort"
            :value="ort"
          />
        </datalist>
        <p class="mb-0 mt-1.5 text-sm text-gray-500 dark:text-gray-400">Vorschläge aus den bisherigen Orten</p>
      </BasicFormGroup>
      <BasicFormGroup
        id="programm-verantwortlich"
        label="Verantwortlich"
        required
      >
        <input
          id="programm-verantwortlich"
          v-model="form.responsible"
          type="text"
          list="programm-verantwortliche"
          autocomplete="off"
          required
        />
        <datalist id="programm-verantwortliche">
          <option
            v-for="name in verantwortliche"
            :key="name"
            :value="name"
          />
        </datalist>
      </BasicFormGroup>
      <BasicEditor
        v-model="form.description"
        label="Beschreibung"
        compact
      />
    </div>
    <div
      class="flex items-center justify-between gap-2 border-t border-gray-200 bg-slate-50 px-5 py-3.5 dark:border-gray-700 dark:bg-slate-900"
    >
      <Button
        v-if="punkt"
        color="outline"
        class="flex items-center !text-red-700 dark:!text-red-400"
        @click="emit('remove')"
      >
        <TrashIcon class="size-5" />
        <span>Löschen</span>
      </Button>
      <Button
        type="submit"
        class="ml-auto flex items-center"
        :disabled="saving"
      >
        <CheckIcon class="size-5" />
        <span>Speichern</span>
      </Button>
    </div>
  </ValidateForm>
</template>
