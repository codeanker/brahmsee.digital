<script setup lang="ts">
import { ArrowLeftIcon } from '@heroicons/vue/24/outline'
import { useMutation } from '@tanstack/vue-query'
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import Ziffernfeld from '@/components/BasicInputs/Ziffernfeld.vue'
import KontoSeite from '@/components/LayoutComponents/KontoSeite.vue'
import Button from '@/components/UIComponents/Button.vue'
import { loginMitCode } from '@/composables/useAuthentication'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import { ValidateForm } from '@codeanker/validation'

const router = useRouter()
const route = useRoute()

const email = ref('')
const schritt = ref<'email' | 'code'>('email')
const code = ref('')
const bleiben = ref(true)

const { mutate: senden, isPending: sendet } = useMutation({
  mutationFn: () => apiClient.authentication.codeAnfordern.mutate({ email: email.value.trim() }),
  onSuccess: () => {
    code.value = ''
    if (schritt.value === 'code') toast.success('Ein neuer Code ist unterwegs.')
    schritt.value = 'code'
  },
  onError: () => toast.error('Der Code konnte nicht angefordert werden. Prüfe die Adresse und deine Verbindung.'),
})

const {
  mutate: anmelden,
  isPending: meldetAn,
  error,
  reset,
} = useMutation({
  mutationFn: () => loginMitCode({ email: email.value.trim(), code: code.value, angemeldetBleiben: bleiben.value }),
  onSuccess: () => router.push(typeof route.query.redirect === 'string' ? route.query.redirect : { name: 'Dashboard' }),
  onError: () => (code.value = ''),
})

function adresseAendern() {
  reset()
  schritt.value = 'email'
}
</script>

<template>
  <KontoSeite
    v-if="schritt === 'email'"
    title="Melde dich mit deiner E-Mail an"
    description="Wir schicken dir einen Code. Ein Passwort brauchst du nicht."
    logo-gross
  >
    <ValidateForm
      class="flex flex-col gap-[22px]"
      @submit="senden()"
    >
      <BasicInput
        id="email"
        v-model="email"
        type="email"
        label="E-Mail-Adresse"
        placeholder="name@example.org"
        input-class="h-[50px] text-[16px]"
        required
      />
      <Button
        type="submit"
        gross
        full
        :disabled="sendet"
        >Code senden</Button
      >
    </ValidateForm>
    <p class="mb-0 text-center text-[14px] text-slate-600 dark:text-gray-400">
      Du verwaltest Veranstaltungen?
      <RouterLink
        :to="{ name: 'LoginVerwaltung', query: route.query }"
        class="link"
        >Zum Login der Verwaltung</RouterLink
      >
    </p>
  </KontoSeite>

  <KontoSeite
    v-else
    title="Code eingeben"
    mobil-ohne-logo
  >
    <template #oben>
      <button
        type="button"
        class="flex h-11 items-center gap-2 self-start font-medium sm:hidden"
        @click="adresseAendern"
      >
        <ArrowLeftIcon class="size-5" />
        Zurück
      </button>
    </template>
    <template #description>
      Wir haben sechs Ziffern an <b class="font-semibold text-primary-950 dark:text-gray-200">{{ email }}</b> geschickt.
    </template>
    <form
      class="flex flex-col gap-[22px]"
      @submit.prevent="code.length === 6 && !meldetAn && anmelden()"
    >
      <Ziffernfeld
        v-model="code"
        fokus
        :disabled="meldetAn"
      />
      <p
        v-if="error"
        role="alert"
        class="mb-0 rounded-lg bg-danger-100 p-3 text-center text-[15px] text-danger-700 dark:bg-red-950 dark:text-red-300"
      >
        {{ errorMessage(error, 'Die Anmeldung hat nicht geklappt. Versuche es noch einmal.', ['UNAUTHORIZED']) }}
      </p>
      <label class="flex items-center gap-3">
        <input
          v-model="bleiben"
          type="checkbox"
          class="size-[18px]"
        />
        Auf diesem Gerät angemeldet bleiben
      </label>
      <Button
        type="submit"
        gross
        full
        :disabled="code.length < 6 || meldetAn"
        >Anmelden</Button
      >
    </form>
    <div
      class="text-slate-600 dark:text-gray-400 max-sm:rounded-[10px] max-sm:bg-gray-100 max-sm:px-4 max-sm:py-3.5 max-sm:text-[15px] max-sm:dark:bg-dark-secondary sm:text-center"
    >
      Nichts angekommen? Schau im Spam-Ordner nach. Codes gibt es nur für Adressen, mit denen schon jemand angemeldet ist.
      <button
        type="button"
        class="link font-semibold"
        :disabled="sendet"
        @click="senden()"
      >
        Code noch einmal schicken
      </button>
      oder
      <button
        type="button"
        class="link font-semibold"
        @click="adresseAendern"
      >
        Adresse ändern
      </button>
    </div>
  </KontoSeite>
</template>
