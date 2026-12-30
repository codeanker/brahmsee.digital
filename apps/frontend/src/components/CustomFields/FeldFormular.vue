<script setup lang="ts">
import { Bars2Icon, CheckIcon, PlusIcon, TrashIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import { computed, nextTick, ref, useTemplateRef } from 'vue'

import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import BasicSwitch from '@/components/BasicInputs/BasicSwitch.vue'
import Button from '@/components/UIComponents/Button.vue'
import { useSortable } from '@/composables/useSortable'
import { CustomFieldTypeMapping, getEnumOptions } from '@codeanker/api'
import { ValidateForm } from '@codeanker/validation'
import { hatOptionen, neueOption, toFeldForm, type Feld, type FeldForm } from './feldForm'

const props = defineProps<{
  /** Vorhandenes Feld oder Vorlage, ohne Angabe ein leeres Feld */
  feld?: Partial<Feld>
  saving?: boolean
  /** Felder der Crew stehen immer im Formular und auf Wunsch als Spalte bei den Angaben */
  crew?: boolean
}>()

const emit = defineEmits<{ save: [form: FeldForm]; remove: [] }>()

const form = ref(toFeldForm(props.feld))
const options = computed({
  get: () => form.value.options,
  set: (value) => (form.value.options = value),
})
const { grabbed, grip, row } = useSortable(options)

const typen = getEnumOptions(CustomFieldTypeMapping)

const optionenListe = useTemplateRef('optionenListe')
async function optionHinzufuegen() {
  form.value.options.push(neueOption())
  await nextTick()
  optionenListe.value?.querySelector<HTMLInputElement>('li:last-child input')?.focus()
}

const versucht = ref(false)
const fehler = computed(() => {
  if (!form.value.formular && !form.value.verwaltung) return 'Das Feld muss mindestens an einer Stelle erscheinen.'
  if (hatOptionen(form.value.type) && !form.value.options.some(({ text }) => text.trim())) {
    return 'Lege mindestens eine Option an.'
  }
  return undefined
})

function submit() {
  versucht.value = true
  if (!fehler.value) emit('save', form.value)
}
</script>

<template>
  <ValidateForm
    class="flex min-h-0 grow flex-col"
    @submit="submit"
  >
    <div class="flex min-h-0 grow flex-col gap-4 overflow-y-auto px-5 pb-5">
      <BasicInput
        v-model="form.name"
        label="Name"
        placeholder="z.B. Schwimmabzeichen"
        required
      />
      <BasicSelect
        v-model="form.type"
        label="Feldtyp"
        :options="typen"
        required
      />
      <BasicInput
        v-model="form.description"
        label="Hilfetext"
        placeholder="Steht im Formular unter dem Feld"
      />

      <fieldset v-if="hatOptionen(form.type)">
        <legend class="mb-1.5 font-medium">Optionen</legend>
        <ul
          ref="optionenListe"
          class="flex flex-col gap-2"
        >
          <li
            v-for="(option, index) in form.options"
            :key="option.id"
            v-bind="row(index)"
            class="flex items-center gap-1.5"
            :class="{ 'opacity-60': grabbed === index }"
          >
            <button
              type="button"
              class="cursor-grab rounded p-1 text-slate-600 dark:text-gray-400"
              :aria-label="`Option ${index + 1} verschieben`"
              title="Ziehen oder mit den Pfeiltasten verschieben"
              v-bind="grip(index)"
            >
              <Bars2Icon class="size-4" />
            </button>
            <input
              v-model="option.text"
              type="text"
              class="min-w-0 grow"
              :aria-label="`Option ${index + 1}`"
            />
            <button
              type="button"
              class="rounded p-2 hover:bg-gray-100 dark:hover:bg-gray-800"
              :aria-label="`Option ${index + 1} entfernen`"
              @click="form.options.splice(index, 1)"
            >
              <XMarkIcon class="size-4" />
            </button>
          </li>
        </ul>
        <Button
          color="outline"
          class="mt-2.5 flex items-center"
          @click="optionHinzufuegen"
        >
          <PlusIcon class="size-5" />
          <span>Option hinzufügen</span>
        </Button>
      </fieldset>

      <div>
        <BasicSwitch
          v-model="form.required"
          label="Pflichtfeld"
        />
        <p
          v-if="!crew"
          class="mb-0 ml-[60px] text-gray-500 dark:text-gray-400">Ohne Angabe lässt sich das Formular nicht abschicken</p>
      </div>
      <BasicSwitch
        v-if="crew"
        v-model="form.crewSpalte"
        label="Als Spalte in der Crew-Planung"
      />

      <fieldset
        v-else
        class="flex flex-col gap-2.5">
        <legend class="mb-1.5 font-medium">Anzeigen</legend>
        <label class="flex items-center gap-2.5">
          <input
            v-model="form.formular"
            type="checkbox"
          />
          Im öffentlichen Anmeldeformular
        </label>
        <label class="flex items-center gap-2.5">
          <input
            v-model="form.verwaltung"
            type="checkbox"
          />
          In der Verwaltung
        </label>
      </fieldset>

      <p
        v-if="versucht && fehler"
        class="mb-0 text-red-700 dark:text-red-400"
        role="alert"
      >
        {{ fehler }}
      </p>
    </div>
    <div
      class="flex items-center justify-between gap-2 border-t border-gray-200 bg-slate-50 px-5 py-3.5 dark:border-gray-700 dark:bg-slate-900"
    >
      <Button
        v-if="feld?.id"
        color="danger-outline"
        class="flex items-center"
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
