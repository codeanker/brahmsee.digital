<script setup lang="ts">
import { CheckCircleIcon } from '@heroicons/vue/24/outline'
import { useMutation, useQuery } from '@tanstack/vue-query'
import { useRouteParams } from '@vueuse/router'
import { computed, ref } from 'vue'

import { apiClient } from '@/api'
import BasicPassword from '@/components/BasicInputs/BasicPassword.vue'
import KontoSeite from '@/components/LayoutComponents/KontoSeite.vue'
import PasswordStrength from '@/components/PasswordStrength.vue'
import Button from '@/components/UIComponents/Button.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import { isStrongPassword } from '@codeanker/helpers'
import { ValidateForm } from '@codeanker/validation'

const password = ref('')
const token = useRouteParams<string>('token')
const stark = computed(() => isStrongPassword(password.value))

const { data: isValid, isLoading } = useQuery({
  queryKey: ['validatePasswordResetToken', token],
  queryFn: () => apiClient.account.validatePasswordResetToken.query({ token: token.value }),
  // Nach dem Speichern gilt der Link nicht mehr. Das soll die Bestätigung nicht überdecken.
  refetchOnWindowFocus: false,
})

const { mutate, error, isSuccess, isPending } = useMutation({
  mutationFn: () => apiClient.account.resetPassword.mutate({ token: token.value, password: password.value }),
})
</script>

<template>
  <KontoSeite
    title="Passwort festlegen"
    description="Damit meldest du dich in der Verwaltung an."
  >
    <template v-if="isSuccess">
      <p
        role="status"
        class="mb-0 flex flex-col items-center gap-2 text-center"
      >
        <CheckCircleIcon class="size-10 text-primary-700 dark:text-primary-500" />
        Dein Passwort ist gespeichert.
      </p>
      <Button
        :to="{ name: 'LoginVerwaltung' }"
        class="flex items-center"
        gross
        full
        >Zum Login</Button
      >
    </template>
    <Loading
      v-else-if="isLoading"
      class="self-center"
    />
    <ValidateForm
      v-else-if="isValid"
      class="flex flex-col gap-4"
      @submit="mutate()"
    >
      <BasicPassword
        id="password"
        v-model="password"
        label="Neues Passwort"
        placeholder="Neues Passwort"
        required
      />
      <div class="text-base">
        <PasswordStrength :password="password" />
      </div>
      <p
        v-if="error"
        role="alert"
        class="mb-0 text-center text-danger-600"
      >
        {{ errorMessage(error, 'Das Passwort konnte nicht gespeichert werden.') }}
      </p>
      <Button
        type="submit"
        gross
        full
        :disabled="isPending || !stark"
        >Passwort speichern</Button
      >
    </ValidateForm>
    <template v-else>
      <p class="mb-0 text-balance text-center">
        Der Link gilt nicht mehr. Vielleicht hast du ihn schon benutzt oder er ist abgelaufen.
      </p>
      <Button
        :to="{ name: 'PasswortReset' }"
        class="flex items-center"
        gross
        full
        >Neuen Link anfordern</Button
      >
    </template>
  </KontoSeite>
</template>
