<script setup lang="ts">
import { CheckCircleIcon } from '@heroicons/vue/24/outline'
import { useMutation } from '@tanstack/vue-query'
import { ref } from 'vue'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import KontoSeite from '@/components/LayoutComponents/KontoSeite.vue'
import Button from '@/components/UIComponents/Button.vue'
import { ValidateForm } from '@codeanker/validation'

const email = ref('')

const { mutate, isSuccess, isPending, isError } = useMutation({
  mutationFn: () => apiClient.account.requestPasswordReset.mutate({ email: email.value.trim() }),
})
</script>

<template>
  <KontoSeite
    title="Passwort vergessen"
    description="Wir schicken dir einen Link, mit dem du ein neues Passwort festlegst."
  >
    <p
      v-if="isSuccess"
      role="status"
      class="mb-0 flex flex-col items-center gap-2 text-balance text-center"
    >
      <CheckCircleIcon class="size-10 text-primary-700 dark:text-primary-500" />
      Gibt es ein Konto zu dieser Adresse, ist die E-Mail unterwegs. Der Link gilt zwei Stunden.
    </p>
    <ValidateForm
      v-else
      class="flex flex-col gap-[22px]"
      @submit="mutate()"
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
      <p
        v-if="isError"
        role="alert"
        class="mb-0 text-center text-danger-600"
      >
        Das hat nicht geklappt. Versuche es noch einmal.
      </p>
      <Button
        type="submit"
        gross
        full
        :disabled="isPending"
        >Link anfordern</Button
      >
    </ValidateForm>
    <RouterLink
      :to="{ name: 'LoginVerwaltung' }"
      class="link self-center text-[14px]"
      >Zurück zum Login</RouterLink
    >
  </KontoSeite>
</template>
