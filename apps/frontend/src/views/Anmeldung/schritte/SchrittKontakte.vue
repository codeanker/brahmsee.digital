<script setup lang="ts">
import { PlusIcon, TrashIcon } from '@heroicons/vue/24/outline'

import BasicCheckbox from '@/components/BasicInputs/BasicCheckbox.vue'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicInputPhoneNumber from '@/components/BasicInputs/BasicInputPhoneNumber.vue'
import CustomFieldEingabe from '@/components/CustomFields/CustomField.vue'
import Button from '@/components/UIComponents/Button.vue'
import type { CustomField } from '@codeanker/api'
import { neuerKontakt, type Entwurf } from './entwurf'

defineProps<{ fragen: CustomField[] }>()
const entwurf = defineModel<Entwurf>({ required: true })
</script>

<template>
  <fieldset
    v-for="(kontakt, index) in entwurf.notfall.personen"
    :key="index"
    class="rounded-xl border border-gray-200 p-4 dark:border-gray-700 sm:p-5"
  >
    <legend class="sr-only">{{ index + 1 }}. Notfallkontakt</legend>
    <div class="grid gap-3.5 sm:grid-cols-2">
      <BasicInput
        v-model="kontakt.firstname"
        label="Vorname"
        required
      />
      <BasicInput
        v-model="kontakt.lastname"
        label="Nachname"
        required
      />
      <BasicInputPhoneNumber
        v-model="kontakt.telefon"
        label="Telefon"
        required
      />
      <div class="flex items-center justify-between gap-3 sm:pt-7">
        <BasicCheckbox
          v-model="kontakt.istErziehungsberechtigt"
          label="Sorgeberechtigt"
        />
        <button
          v-if="entwurf.notfall.personen.length > 1"
          type="button"
          class="flex min-h-10 items-center gap-2 text-red-700 hover:underline dark:text-red-400"
          :aria-label="`${kontakt.firstname || `${index + 1}. Kontakt`} entfernen`"
          @click="entwurf.notfall.personen.splice(index, 1)"
        >
          <TrashIcon class="size-[18px]" /> Entfernen
        </button>
      </div>
    </div>
  </fieldset>
  <Button
    color="outline"
    class="flex items-center self-start"
    @click="entwurf.notfall.personen.push(neuerKontakt())"
  >
    <PlusIcon class="size-[18px]" />
    <span>Weiterer Kontakt</span>
  </Button>

  <template v-if="fragen.length > 0">
    <h2 class="mb-0 mt-1.5 text-[16px] font-[650] leading-[23px]">Fragen der Gliederung</h2>
    <div
      v-for="frage in fragen"
      :key="frage.id"
    >
      <CustomFieldEingabe
        v-model="entwurf.antworten[frage.id]"
        :field="frage"
      />
      <p
        v-if="frage.description"
        class="mb-0 mt-1.5 text-[13px] leading-[18px] text-slate-600 dark:text-gray-400"
      >
        {{ frage.description }}
      </p>
    </div>
  </template>
</template>
