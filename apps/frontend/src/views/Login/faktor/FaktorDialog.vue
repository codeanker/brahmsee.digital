<script setup lang="ts">
import { useMutation } from '@tanstack/vue-query'
import { ref } from 'vue'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import BasicPassword from '@/components/BasicInputs/BasicPassword.vue'
import Button from '@/components/UIComponents/Button.vue'
import Dialog from '@/components/UIComponents/Dialog.vue'
import { ValidateForm } from '@codeanker/validation'
import AppVerbinden from './AppVerbinden.vue'
import CodesSichern from './CodesSichern.vue'
import FehlerText from './FehlerText.vue'
import { legePasskeyAn } from './passkey'

/** Ändert den eigenen Login. Eine offene Sitzung allein reicht dafür nicht, erst kommt das Passwort. */
const { was } = defineProps<{ was: 'APP' | 'PASSKEY' | 'CODES' }>()
const emit = defineEmits<{ close: [geaendert: boolean] }>()

const titel = { APP: 'App verbinden', PASSKEY: 'Passkey einrichten', CODES: 'Neue Codes erzeugen' }[was]

const passwort = ref('')
const ausweis = ref<string>()
const codes = ref<string[]>()

function fertig() {
  toast.success(was === 'APP' ? 'Die App ist verbunden' : 'Der Passkey ist eingerichtet')
  emit('close', true)
}

const {
  mutate: weiter,
  isPending,
  error,
} = useMutation({
  mutationFn: async () => {
    if (was === 'CODES') {
      codes.value = await apiClient.account.faktorCodesErneuern.mutate({ passwort: passwort.value })
      return
    }
    const antwort = await apiClient.account.faktorErgaenzen.mutate({ passwort: passwort.value })
    if (was === 'APP') {
      ausweis.value = antwort.ausweis
      return
    }
    await legePasskeyAn(antwort.ausweis)
    fertig()
  },
})
</script>

<template>
  <Dialog
    :title="titel"
    :description="
      codes
        ? 'Die bisherigen Codes gelten nicht mehr.'
        : ausweis
          ? 'Jede App für Einmalcodes geht, auch dein Passwortmanager.'
          : 'Bestätige zuerst mit deinem Passwort.'
    "
    schmal
    @close="emit('close', codes !== undefined)"
  >
    <div class="pb-1 text-[16px] leading-6">
      <CodesSichern
        v-if="codes"
        :codes="codes"
        @fertig="emit('close', true)"
      />
      <AppVerbinden
        v-else-if="ausweis"
        :ausweis="ausweis"
        @fertig="fertig"
      />
      <ValidateForm
        v-else
        class="flex flex-col gap-4"
        @submit="weiter()"
      >
        <BasicPassword
          id="passwort"
          v-model="passwort"
          label="Passwort"
          placeholder="Passwort"
          breite="voll"
          required
        />
        <FehlerText :fehler="error" />
        <Button
          type="submit"
          class="self-end"
          :disabled="isPending"
          >Weiter</Button
        >
      </ValidateForm>
    </div>
  </Dialog>
</template>
