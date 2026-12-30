<script lang="ts">
export type Frage = RouterOutput['faq']['list'][string][number]
</script>

<script setup lang="ts">
import { CheckIcon, TrashIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import { ref } from 'vue'

import BasicEditor from '@/components/BasicInputs/BasicEditor.vue'
import BasicFormGroup from '@/components/BasicInputs/components/BasicFormGroup.vue'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import Button from '@/components/UIComponents/Button.vue'
import type { RouterInput, RouterOutput } from '@codeanker/api'
import { ValidateForm } from '@codeanker/validation'

const { frage } = defineProps<{
  /** Fehlt bei einer neuen Frage */
  frage?: Frage
  kategorien: string[]
  saving: boolean
}>()

const emit = defineEmits<{ save: [faq: RouterInput['faq']['create']['faq']]; remove: []; close: [] }>()

const form = ref({
  question: frage?.question ?? '',
  category: frage?.category ?? '',
  answer: frage?.answer ?? '',
})
</script>

<template>
  <section
    class="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700"
    aria-labelledby="frage-titel"
  >
    <div class="flex items-center justify-between gap-3 px-5 pb-3 pt-4">
      <h2
        id="frage-titel"
        class="mb-0 text-lg font-semibold"
      >
        {{ frage ? 'Frage bearbeiten' : 'Neue Frage' }}
      </h2>
      <button
        type="button"
        class="rounded-lg border border-gray-200 p-2 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800"
        aria-label="Schließen"
        @click="emit('close')"
      >
        <XMarkIcon class="size-4" />
      </button>
    </div>
    <ValidateForm @submit="emit('save', form)">
      <div class="flex flex-col gap-4 px-5 pb-5">
        <BasicInput
          v-model="form.question"
          label="Frage"
          required
        />
        <BasicFormGroup
          id="frage-kategorie"
          label="Kategorie"
          required
        >
          <input
            id="frage-kategorie"
            v-model="form.category"
            type="text"
            list="frage-kategorien"
            autocomplete="off"
            maxlength="200"
            required
          />
          <datalist id="frage-kategorien">
            <option
              v-for="kategorie in kategorien"
              :key="kategorie"
              :value="kategorie"
            />
          </datalist>
          <p class="mb-0 mt-1.5 text-sm text-slate-600 dark:text-gray-400">
            Eine vorhandene wählen oder eine neue eintippen
          </p>
        </BasicFormGroup>
        <BasicEditor
          v-model="form.answer"
          label="Antwort"
        />
      </div>
      <div
        class="flex items-center justify-between gap-2 border-t border-gray-200 bg-slate-50 px-5 py-3.5 dark:border-gray-700 dark:bg-slate-900"
      >
        <Button
          v-if="frage"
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
  </section>
</template>
