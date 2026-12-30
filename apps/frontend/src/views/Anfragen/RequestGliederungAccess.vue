<script setup lang="ts">
import { ClockIcon } from '@heroicons/vue/24/outline'
import { useMutation, useQuery } from '@tanstack/vue-query'
import { ref } from 'vue'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import GliederungSuche from '@/components/forms/access/GliederungSuche.vue'
import KontoSeite from '@/components/LayoutComponents/KontoSeite.vue'
import Button from '@/components/UIComponents/Button.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import { loggedInAccount, logout, wartetAufZugriff } from '@/composables/useAuthentication'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import { formatDate } from '@codeanker/helpers'
import { ValidateForm } from '@codeanker/validation'

const gliederungId = ref<string>()

const {
  data: anfragen,
  isLoading,
  refetch,
} = useQuery({
  queryKey: ['listOwnGliederungAdminRequests'],
  queryFn: () => apiClient.access.listOwnGliederungAdminRequests.query(),
})

const { mutate, isPending } = useMutation({
  // Das Formular verlangt die Gliederung, bevor es abschickt
  mutationFn: () => apiClient.access.requestGliederungAdminCreate.mutate({ gliederungId: gliederungId.value! }),
  onSuccess: async () => {
    toast.success('Anfrage gesendet')
    await refetch()
  },
  onError: (error) => toast.error(errorMessage(error, 'Die Anfrage konnte nicht gesendet werden.', ['FORBIDDEN'])),
})
</script>

<template>
  <KontoSeite
    title="Zugriff auf eine Gliederung"
    :description="
      anfragen?.length
        ? 'Sobald die Gliederung zustimmt, bekommst du eine E-Mail.'
        : 'Für welche Gliederung organisierst du mit? Sie bestätigt danach deinen Zugriff.'
    "
  >
    <Loading
      v-if="isLoading"
      class="self-center"
    />
    <ul
      v-else-if="anfragen?.length"
      class="flex flex-col gap-2"
    >
      <li
        v-for="anfrage in anfragen"
        :key="anfrage.id"
        class="flex items-center gap-3 rounded-xl bg-gray-50 px-4 py-3.5 dark:bg-dark-secondary"
      >
        <ClockIcon class="size-6 shrink-0 text-slate-600 dark:text-gray-400" />
        <span>
          <span class="block font-medium">{{ anfrage.gliederung.name }}</span>
          <span class="block text-sm text-slate-600 dark:text-gray-400"
            >Angefragt am {{ formatDate(anfrage.createdAt) }}, noch nicht bestätigt</span
          >
        </span>
      </li>
    </ul>
    <ValidateForm
      v-else
      class="flex flex-col gap-[22px]"
      @submit="mutate()"
    >
      <GliederungSuche v-model="gliederungId" />
      <Button
        type="submit"
        gross
        full
        :disabled="isPending"
        >Zugriff anfragen</Button
      >
    </ValidateForm>
    <p class="mb-0 text-center text-[14px] text-slate-600 dark:text-gray-400">
      <template v-if="wartetAufZugriff">
        Angemeldet als {{ loggedInAccount?.email }}.
        <button
          type="button"
          class="link"
          @click="logout()"
        >
          Abmelden
        </button>
      </template>
      <RouterLink
        v-else
        :to="{ name: 'Meine Personen' }"
        class="link"
        >Zurück</RouterLink
      >
    </p>
  </KontoSeite>
</template>
