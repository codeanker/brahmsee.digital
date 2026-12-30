<script setup lang="ts">
import { ArrowLeftIcon } from '@heroicons/vue/24/outline'
import { useMutation } from '@tanstack/vue-query'
import { PinInputInput, PinInputRoot } from 'reka-ui'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import KontoSeite from '@/components/LayoutComponents/KontoSeite.vue'
import Button from '@/components/UIComponents/Button.vue'
import { loginMitCode } from '@/composables/useAuthentication'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import { ValidateForm } from '@codeanker/validation'

const router = useRouter()
const route = useRoute()

const email = ref('')
const schritt = ref<'email' | 'code'>('email')
const ziffern = ref<string[]>([])
const bleiben = ref(true)
const code = computed(() => ziffern.value.join(''))

const { mutate: senden, isPending: sendet } = useMutation({
  mutationFn: () => apiClient.authentication.codeAnfordern.mutate({ email: email.value.trim() }),
  onSuccess: () => {
    ziffern.value = []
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
  onError: () => (ziffern.value = []),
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
      <PinInputRoot
        v-model="ziffern"
        type="text"
        otp
        class="grid grid-cols-6 gap-2 sm:gap-2.5"
        :disabled="meldetAn"
      >
        <PinInputInput
          v-for="(_, index) in 6"
          :key="index"
          :index="index"
          :aria-label="`Ziffer ${index + 1}`"
          :autofocus="index === 0"
          inputmode="numeric"
          class="h-[62px] w-full min-w-0 rounded-[10px] border border-slate-400 bg-white p-0 text-center text-[26px] font-semibold text-primary-950 focus:border-2 focus:border-primary-700 focus:bg-white dark:border-gray-600 dark:bg-dark-secondary dark:text-gray-100 dark:focus:bg-dark-primary sm:h-[66px] sm:border-gray-100 sm:bg-gray-100 dark:sm:bg-dark-secondary"
        />
      </PinInputRoot>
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
