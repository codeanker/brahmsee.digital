<script setup lang="ts">
import { CheckCircleIcon, FaceFrownIcon } from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'
import { useRouteParams } from '@vueuse/router'

import { apiClient } from '@/api'
import KontoSeite from '@/components/LayoutComponents/KontoSeite.vue'
import Button from '@/components/UIComponents/Button.vue'
import Loading from '@/components/UIComponents/Loading.vue'

const token = useRouteParams<string>('activationToken')

// Der Link gilt einmal: nur beim Öffnen einlösen, nicht noch einmal beim Zurückkehren in den Tab
const { data: bestaetigt, isLoading } = useQuery({
  queryKey: ['emailConfirm', token],
  queryFn: async () => {
    const { status } = await apiClient.account.emailConfirm.mutate({ activationToken: token.value })
    return status === 'AccountActivated'
  },
  staleTime: Infinity,
  retry: false,
})
</script>

<template>
  <KontoSeite
    :title="isLoading ? 'Einen Moment' : bestaetigt ? 'E-Mail-Adresse bestätigt' : 'Der Link gilt nicht mehr'"
    :description="
      isLoading
        ? 'Wir prüfen deinen Link.'
        : bestaetigt
          ? 'Du kannst dich jetzt anmelden.'
          : 'Vielleicht hast du ihn schon benutzt. Versuche dich anzumelden.'
    "
  >
    <Loading
      v-if="isLoading"
      class="self-center"
    />
    <template v-else>
      <component
        :is="bestaetigt ? CheckCircleIcon : FaceFrownIcon"
        class="size-12 self-center text-primary-700 dark:text-primary-500"
      />
      <Button
        :to="{ name: 'Login' }"
        class="flex items-center"
        gross
        full
        >Zum Login</Button
      >
    </template>
  </KontoSeite>
</template>
