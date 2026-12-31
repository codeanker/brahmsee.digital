<script setup lang="ts">
import { ArrowRightIcon, DevicePhoneMobileIcon, FingerPrintIcon } from '@heroicons/vue/24/outline'
import { useMutation } from '@tanstack/vue-query'
import { ref } from 'vue'

import Button from '@/components/UIComponents/Button.vue'
import RadioKarten from '@/components/UIComponents/RadioKarten.vue'
import type { RouterOutput } from '@codeanker/api'
import AppVerbinden from './AppVerbinden.vue'
import CodesSichern from './CodesSichern.vue'
import FaktorSeite from './FaktorSeite.vue'
import FehlerText from './FehlerText.vue'
import { kannPasskey, legePasskeyAn } from './passkey'

type Eingerichtet = RouterOutput['authentication']['faktorAppEinrichten']

/** Einrichten nach dem Passwort. In die Anwendung geht es erst, wenn die Codes gesichert sind. */
const { ausweis } = defineProps<{ ausweis: string }>()
const emit = defineEmits<{ fertig: [Eingerichtet]; abbrechen: [] }>()

const wege = [
  {
    value: 'APP' as const,
    label: 'App mit Code',
    description: 'Eine App auf deinem Smartphone zeigt alle 30 Sekunden einen neuen Code.',
    symbol: DevicePhoneMobileIcon,
  },
  {
    value: 'PASSKEY' as const,
    label: 'Passkey',
    description: 'Du bestätigst mit Fingerabdruck, Gesicht oder der PIN deines Geräts.',
    symbol: FingerPrintIcon,
  },
].filter(({ value }) => value === 'APP' || kannPasskey)

const weg = ref<'APP' | 'PASSKEY'>('APP')
const verbindetApp = ref(false)
const eingerichtet = ref<Eingerichtet>()

const {
  mutate: passkey,
  isPending,
  error,
} = useMutation({
  mutationFn: () => legePasskeyAn(ausweis),
  onSuccess: (antwort) => (eingerichtet.value = antwort),
})
const weiter = () => (weg.value === 'APP' ? (verbindetApp.value = true) : passkey())
</script>

<template>
  <FaktorSeite
    v-if="eingerichtet"
    key="codes"
    title="Codes sichern"
    description="Damit kommst du hinein, wenn dein Smartphone weg ist. Jeder Code gilt einmal."
    :schritt="3"
  >
    <CodesSichern
      :codes="eingerichtet.codes"
      @fertig="emit('fertig', eingerichtet)"
    />
  </FaktorSeite>

  <FaktorSeite
    v-else-if="verbindetApp"
    key="app"
    title="App verbinden"
    description="Jede App für Einmalcodes geht, auch dein Passwortmanager."
    :schritt="2"
    zurueck="Zurück zur Auswahl"
    @zurueck="verbindetApp = false"
  >
    <AppVerbinden
      :ausweis="ausweis"
      @fertig="eingerichtet = $event"
    />
  </FaktorSeite>

  <FaktorSeite
    v-else
    key="auswahl"
    title="Zweiten Faktor einrichten"
    description="Für den Login mit Passwort brauchst du ab jetzt einen zweiten Nachweis. Das schützt die Daten der Kinder."
    :schritt="1"
  >
    <form
      class="flex flex-col gap-[21px]"
      @submit.prevent="!isPending && weiter()"
    >
      <RadioKarten
        v-model="weg"
        label="Zweiter Faktor"
        ohne-ueberschrift
        :options="wege"
      />
      <FehlerText :fehler="error" />
      <Button
        type="submit"
        gross
        full
        class="mt-[13px] flex items-center"
        :disabled="isPending"
      >
        <span>Weiter</span>
        <ArrowRightIcon class="size-[18px]" />
      </Button>
    </form>
    <p class="mb-0 mt-[13px] text-center text-[13px] text-slate-600 dark:text-gray-400">
      Mit DLRG ISC brauchst du das nicht.
      <button
        type="button"
        class="link"
        @click="emit('abbrechen')"
      >
        Zum Login
      </button>
    </p>
  </FaktorSeite>
</template>
