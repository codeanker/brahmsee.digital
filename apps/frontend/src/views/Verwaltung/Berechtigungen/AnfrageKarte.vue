<script setup lang="ts">
import { CheckIcon } from '@heroicons/vue/24/outline'
import { useMutation, useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import { useRollenAenderung } from '@/components/rollen/useRollenAenderung'
import Button from '@/components/UIComponents/Button.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import UserLogo from '@/components/UIComponents/UserLogo.vue'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import { seitText } from '@/helpers/wann'
import { AccountStatusMapping, ROLLE_GLIEDERUNG_ADMIN, type RouterOutput } from '@codeanker/api'

const { anfrage, mitRolle } = defineProps<{
  anfrage: RouterOutput['access']['listAllGliederungAdminRequests']['data'][number]
  /** Die Rolle steht vor dem Bestätigen zur Auswahl */
  mitRolle?: boolean
}>()

const name = computed(() => `${anfrage.account.person.firstname} ${anfrage.account.person.lastname}`)
const rolleId = ref(ROLLE_GLIEDERUNG_ADMIN)
const { data: rollen } = useQuery({
  queryKey: ['rolle', 'vergebbar', { gliederungId: anfrage.gliederungId }],
  queryFn: () => apiClient.rolle.vergebbar.query({ gliederungId: anfrage.gliederungId }),
  enabled: () => mitRolle,
})

const neuLaden = useRollenAenderung()
const { mutate: entscheiden, isPending } = useMutation({
  mutationFn: (decision: boolean) =>
    apiClient.access.requestGliederungAdminDecide.mutate({ requestId: anfrage.id, decision, rolleId: rolleId.value }),
  onSuccess: async (bestaetigt) => {
    toast.success(bestaetigt ? `${name.value} hat jetzt Zugriff` : 'Anfrage abgelehnt')
    await neuLaden()
  },
  onError: (error) => toast.error(errorMessage(error, 'Die Entscheidung konnte nicht gespeichert werden.')),
})
</script>

<template>
  <li
    class="card grid grid-cols-1 items-center gap-4 !px-[18px] !py-4"
    :class="mitRolle ? 'lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1.1fr)_210px_auto]' : 'md:grid-cols-[minmax(0,1.5fr)_minmax(0,1.3fr)_auto]'"
  >
    <div class="flex min-w-0 items-center gap-[11px]">
      <UserLogo
        :name="name"
        :photo-id="anfrage.account.person.photoId"
        css-classes="size-10 shrink-0"
      />
      <span class="min-w-0">
        <span class="block font-semibold">{{ name }}</span>
        <span class="block break-all text-sm text-slate-600 dark:text-gray-400">{{ anfrage.account.email }}</span>
      </span>
    </div>
    <p class="mb-0 text-slate-600 dark:text-gray-400">
      möchte Zugriff auf
      <b class="block font-semibold text-primary-950 dark:text-gray-200">{{ anfrage.gliederung.name }}</b>
      <span
        v-if="mitRolle"
        class="text-sm"
        >{{ seitText(anfrage.createdAt) }}</span
      >
    </p>
    <BasicSelect
      v-if="mitRolle"
      v-model="rolleId"
      label="Rolle"
      breite="voll"
      :options="(rollen ?? []).map((rolle) => ({ value: rolle.id, label: rolle.name }))"
    />
    <div
      class="flex flex-wrap items-center gap-2"
      :class="{ 'lg:self-end': mitRolle }"
    >
      <span
        v-if="!mitRolle"
        class="mr-3 text-slate-600 dark:text-gray-400"
        >{{ seitText(anfrage.createdAt) }}</span
      >
      <p
        v-if="anfrage.account.status !== 'AKTIV'"
        class="mb-0 text-danger-600 dark:text-danger-400"
      >
        Der Account ist {{ AccountStatusMapping[anfrage.account.status].human.toLowerCase() }}.
      </p>
      <ConfirmDialog
        title="Anfrage ablehnen?"
        :description="`${name} bekommt darüber eine E-Mail.`"
        action="Ablehnen"
        @confirm="entscheiden(false)"
      >
        <Button
          color="outline"
          :disabled="isPending"
          :aria-label="`Anfrage von ${name} ablehnen`"
          >Ablehnen</Button
        >
      </ConfirmDialog>
      <Button
        v-if="anfrage.account.status === 'AKTIV'"
        class="flex items-center"
        :disabled="isPending"
        :aria-label="`Anfrage von ${name} bestätigen`"
        @click="entscheiden(true)"
      >
        <CheckIcon class="size-5" />
        <span>Bestätigen</span>
      </Button>
    </div>
  </li>
</template>
