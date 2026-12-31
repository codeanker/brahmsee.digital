<script setup lang="ts">
import { FingerPrintIcon, KeyIcon } from '@heroicons/vue/24/outline'
import { useMutation } from '@tanstack/vue-query'
import { computed, ref } from 'vue'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import Ziffernfeld from '@/components/BasicInputs/Ziffernfeld.vue'
import Button from '@/components/UIComponents/Button.vue'
import Hinweis from '@/components/UIComponents/Hinweis.vue'
import { saveGeraet } from '@/helpers/session'
import type { RouterInput, RouterOutput } from '@codeanker/api'
import { ValidateForm } from '@codeanker/validation'
import FaktorSeite from './FaktorSeite.vue'
import FehlerText from './FehlerText.vue'
import { bestaetigeMitPasskey, kannPasskey } from './passkey'

const { ausweis, wege } = defineProps<{ ausweis: string; wege: ('APP' | 'PASSKEY')[] }>()
const emit = defineEmits<{
  fertig: [RouterOutput['authentication']['faktorPruefen']]
  /** Mit einem Wiederherstellungscode geht es nur zum Einrichten */
  einrichten: [ausweis: string]
  abbrechen: []
}>()

const mitApp = computed(() => wege.includes('APP'))
const mitPasskey = computed(() => wege.includes('PASSKEY') && kannPasskey)

const code = ref('')
const merken = ref(false)

type Nachweis = RouterInput['authentication']['faktorPruefen']['nachweis']
const {
  mutate: anmelden,
  isPending,
  error,
  reset,
} = useMutation({
  mutationFn: async (nachweis: () => Nachweis | Promise<Nachweis>) =>
    apiClient.authentication.faktorPruefen.mutate({ ausweis, nachweis: await nachweis(), geraetMerken: merken.value }),
  onSuccess: (antwort) => {
    if (antwort.geraet) saveGeraet(antwort.geraet)
    emit('fertig', antwort)
  },
  onError: () => (code.value = ''),
})
const mitCode = () => anmelden(() => ({ code: code.value }))
const passkeyVerwenden = () => anmelden(async () => ({ passkey: await bestaetigeMitPasskey(ausweis) }))

const wiederherstellen = ref(false)
const ersatzcode = ref('')
const {
  mutate: einloesen,
  isPending: loestEin,
  error: einloesefehler,
} = useMutation({
  mutationFn: () => apiClient.authentication.faktorWiederherstellen.mutate({ ausweis, code: ersatzcode.value }),
  onSuccess: (antwort) => emit('einrichten', antwort.ausweis),
})

function zumErsatzcode() {
  reset()
  wiederherstellen.value = true
}
</script>

<template>
  <FaktorSeite
    v-if="wiederherstellen"
    key="wiederherstellen"
    title="Wiederherstellungscode eingeben"
    description="Einer der acht Codes, die du beim Einrichten gesichert hast."
    zurueck="Zurück zum Login"
    @zurueck="emit('abbrechen')"
  >
    <ValidateForm
      class="flex flex-col gap-[21px]"
      @submit="einloesen()"
    >
      <BasicInput
        id="wiederherstellungscode"
        v-model="ersatzcode"
        label="Code"
        placeholder="XXXX-XXXX"
        breite="voll"
        autocomplete="off"
        required
      />
      <FehlerText :fehler="einloesefehler" />
      <Button
        type="submit"
        gross
        full
        class="mt-[13px]"
        :disabled="loestEin"
        >Anmelden</Button
      >
    </ValidateForm>
    <Hinweis
      art="info"
      class="mt-[13px]"
      >Danach richtest du deinen zweiten Faktor neu ein.</Hinweis>
    <div class="border-t border-gray-200 pt-[21px] text-slate-600 dark:border-gray-700 dark:text-gray-400">
      <b class="block font-semibold text-primary-950 dark:text-gray-200">Kein Code mehr da?</b>
      Ein System Admin kann deinen zweiten Faktor zurücksetzen.
    </div>
  </FaktorSeite>

  <FaktorSeite
    v-else
    key="abfragen"
    :title="mitApp ? 'Code eingeben' : 'Mit Passkey bestätigen'"
    :description="
      mitApp
        ? 'Öffne deine App für Einmalcodes und gib die sechs Ziffern für brahmsee.digital ein.'
        : 'Bestätige mit Fingerabdruck, Gesicht oder der PIN deines Geräts.'
    "
    zurueck="Zurück zum Login"
    @zurueck="emit('abbrechen')"
  >
    <form
      class="flex flex-col gap-[21px]"
      @submit.prevent="mitApp ? code.length === 6 && !isPending && mitCode() : passkeyVerwenden()"
    >
      <Ziffernfeld
        v-if="mitApp"
        v-model="code"
        fokus
        :disabled="isPending"
      />
      <FehlerText :fehler="error" />
      <label class="flex min-h-7 items-start gap-2 leading-[22px]">
        <input
          v-model="merken"
          type="checkbox"
          class="mt-0.5 size-[18px]"
        />
        Auf diesem Gerät 30 Tage lang nicht mehr fragen
      </label>
      <Button
        type="submit"
        gross
        full
        class="mt-[13px]"
        :disabled="isPending || (mitApp ? code.length < 6 : !mitPasskey)"
        >{{ mitApp ? 'Anmelden' : 'Passkey verwenden' }}</Button
      >
    </form>
    <div class="mt-[13px] flex flex-col gap-2 border-t border-gray-200 pt-[21px] dark:border-gray-700">
      <span class="text-slate-600 dark:text-gray-400">{{
        mitApp ? 'App nicht zur Hand?' : kannPasskey ? 'Passkey nicht zur Hand?' : 'Dieser Browser kann keine Passkeys.'
      }}</span>
      <Button
        v-if="mitApp && mitPasskey"
        color="outline"
        gross
        full
        class="flex items-center"
        :disabled="isPending"
        @click="passkeyVerwenden"
      >
        <FingerPrintIcon class="size-[18px]" />
        <span>Passkey verwenden</span>
      </Button>
      <Button
        color="outline"
        gross
        full
        class="flex items-center"
        @click="zumErsatzcode"
      >
        <KeyIcon class="size-[18px]" />
        <span>Wiederherstellungscode eingeben</span>
      </Button>
    </div>
  </FaktorSeite>
</template>
