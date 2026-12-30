<script setup lang="ts">
import { CheckCircleIcon } from '@heroicons/vue/24/outline'
import { useMutation } from '@tanstack/vue-query'
import { ref } from 'vue'

import { apiClient } from '@/api'
import BasicCheckbox from '@/components/BasicInputs/BasicCheckbox.vue'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import GliederungSuche from '@/components/forms/access/GliederungSuche.vue'
import KontoSeite from '@/components/LayoutComponents/KontoSeite.vue'
import Button from '@/components/UIComponents/Button.vue'
import { ValidateForm } from '@codeanker/validation'

const person = ref({ firstname: '', lastname: '', email: '' })
const gliederungId = ref<string>()
const datenschutz = ref(false)

const { mutate, isPending, isSuccess, isError } = useMutation({
  mutationFn: () =>
    // Das Formular verlangt die Gliederung, bevor es abschickt
    apiClient.account.gliederungCreate.mutate({ ...person.value, gliederungId: gliederungId.value! }),
})
</script>

<template>
  <KontoSeite
    v-if="isSuccess"
    title="Schau in dein Postfach"
  >
    <p
      role="status"
      class="mb-0 flex flex-col items-center gap-3 text-balance text-center"
    >
      <CheckCircleIcon class="size-10 text-primary-700 dark:text-primary-500" />
      <span>
        Wir haben dir eine E-Mail an <b class="font-semibold">{{ person.email }}</b> geschickt. Lege darüber dein Passwort
        fest. Die Gliederung bestätigt danach deinen Zugriff.
      </span>
    </p>
  </KontoSeite>
  <KontoSeite
    v-else
    title="Ich organisiere für eine Gliederung mit"
    description="Danach bestätigt die Gliederung deinen Zugriff."
  >
    <a
      href="/api/connect/dlrg/login"
      class="flex h-[50px] items-center justify-center rounded-lg bg-[#c8040f] font-medium text-white transition hover:bg-[#a8030c]"
      >Weiter mit DLRG ISC</a
    >
    <div class="flex items-center gap-3 text-[14px] text-slate-600 dark:text-gray-400">
      <span class="h-px grow bg-gray-200 dark:bg-gray-700" />
      oder mit E-Mail
      <span class="h-px grow bg-gray-200 dark:bg-gray-700" />
    </div>
    <ValidateForm
      class="flex flex-col gap-4"
      @submit="mutate()"
    >
      <div class="grid gap-4 sm:grid-cols-2">
        <BasicInput
          id="vorname"
          v-model="person.firstname"
          label="Vorname"
          placeholder=" "
          required
        />
        <BasicInput
          id="nachname"
          v-model="person.lastname"
          label="Nachname"
          placeholder=" "
          required
        />
      </div>
      <BasicInput
        id="email"
        v-model="person.email"
        type="email"
        label="E-Mail-Adresse"
        placeholder="name@example.org"
        required
      />
      <GliederungSuche v-model="gliederungId" />
      <BasicCheckbox
        id="datenschutz"
        v-model="datenschutz"
        name="Hinweise zum Datenschutz"
        required
      >
        <label for="datenschutz">
          Ich habe die
          <RouterLink
            :to="{ name: 'Datenschutz' }"
            target="_blank"
            class="link"
            >Hinweise zum Datenschutz</RouterLink
          >
          gelesen.
        </label>
      </BasicCheckbox>
      <p
        v-if="isError"
        role="alert"
        class="mb-0 text-center text-danger-600"
      >
        Die Anfrage konnte nicht gesendet werden. Prüfe deine Angaben und versuche es noch einmal.
      </p>
      <Button
        type="submit"
        gross
        full
        :disabled="isPending"
        >Zugriff anfragen</Button
      >
    </ValidateForm>
    <p class="mb-0 text-center text-slate-600 dark:text-gray-400">
      Du möchtest ein Kind anmelden? Dafür brauchst du kein Konto.
    </p>
  </KontoSeite>
</template>
