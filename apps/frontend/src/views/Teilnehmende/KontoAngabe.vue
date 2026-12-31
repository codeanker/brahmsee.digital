<script setup lang="ts">
import { istIban } from '@codeanker/api'
import { ref } from 'vue'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import FormDialog from '@/components/UIComponents/FormDialog.vue'
import { useSpeichern } from '@/composables/useSpeichern'

/** Konto für Erstattungen, gekürzt angezeigt. Es gilt für alles, was der Account danach einreicht. */
const { konto, person } = defineProps<{ konto: { inhaber: string; iban: string } | null; person: string; titel: string }>()

const form = ref<{ inhaber: string; iban: string }>()
const { mutate: speichern, isPending } = useSpeichern(() => apiClient.finanzen.bankverbindungPatch.mutate(form.value!), {
  laedt: [['reisekosten', 'eigene'], ['finanzen', 'eigene']],
  erfolg: 'Konto gespeichert',
  fehler: 'Das Konto konnte nicht gespeichert werden.',
  danach: () => (form.value = undefined),
})
const oeffnen = () => (form.value = { inhaber: konto?.inhaber ?? person, iban: '' })
</script>

<template>
  <div class="flex items-center justify-between gap-3 rounded-lg bg-slate-100 px-3.5 py-3 dark:bg-slate-800">
    <span class="min-w-0">
      <span class="block font-medium">{{ titel }}</span>
      <span class="block text-sm text-slate-600 dark:text-gray-400">{{ konto?.iban ?? 'Noch kein Konto eingetragen' }}</span>
    </span>
    <button
      type="button"
      class="font-medium text-primary-700 underline dark:text-primary-400"
      :aria-label="konto ? 'Konto ändern' : 'Konto eintragen'"
      @click="oeffnen"
    >
      {{ konto ? 'Ändern' : 'Eintragen' }}
    </button>
    <FormDialog
      v-if="form"
      title="Konto für Erstattungen"
      description="Hierhin gehen Reisekosten und Auslagen, die du ab jetzt einreichst."
      :saving="isPending"
      :disabled="!istIban(form.iban) || form.inhaber.trim() === ''"
      @submit="speichern()"
      @close="form = undefined"
    >
      <BasicInput
        v-model="form.inhaber"
        label="Kontoinhaber*in"
        :maxlength="70"
        required
      />
      <BasicInput
        v-model="form.iban"
        label="IBAN"
        placeholder="DE"
        autocapitalize="characters"
        :maxlength="42"
        required
      />
    </FormDialog>
  </div>
</template>
