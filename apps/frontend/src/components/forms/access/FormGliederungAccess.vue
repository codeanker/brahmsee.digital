<script setup lang="ts">
import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { ref } from 'vue'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import BasicTypeahead from '@/components/BasicInputs/BasicTypeahead.vue'
import FormSheet from '@/components/UIComponents/FormSheet.vue'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import type { RouterOutput } from '@codeanker/api'

type Account = RouterOutput['account']['verwaltungList']['data'][number]
type Gliederung = RouterOutput['gliederung']['publicList'][number]

/** Steht Account oder Gliederung schon fest, wird danach nicht mehr gefragt */
const props = defineProps<{ accountId?: string; gliederungId?: string; description?: string }>()
const emit = defineEmits<{ close: [] }>()

const account = ref<Account>()
const gliederung = ref<Gliederung>()

const accountsSuchen = async (search: string) =>
  (await apiClient.account.verwaltungList.query({ filter: { search } })).data
const gliederungenSuchen = (name: string) =>
  apiClient.gliederung.publicList.query({ filter: { name }, orderBy: [], pagination: { take: 100, skip: 0 } })

const queryClient = useQueryClient()
const { mutate, isPending } = useMutation({
  mutationFn: () =>
    apiClient.access.createForGliederung.mutate({
      accountId: props.accountId ?? account.value!.id,
      gliederungId: props.gliederungId ?? gliederung.value!.id,
    }),
  onSuccess: async () => {
    toast.success('Zugriff vergeben')
    emit('close')
    await Promise.all(
      ['listAllGliederungAdminRequests', 'account', 'gliederung'].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] })
      )
    )
  },
  onError: (error) => toast.error(errorMessage(error, 'Der Zugriff konnte nicht vergeben werden.')),
})
</script>

<template>
  <FormSheet
    title="Zugriff vergeben"
    :description="description"
    action="Vergeben"
    :saving="isPending"
    @submit="mutate()"
    @close="emit('close')"
  >
    <BasicTypeahead
      v-if="!gliederungId"
      v-model="gliederung"
      :query="gliederungenSuchen"
      :input-formatter="(result) => result?.name"
      :result-formatter="(result) => result.name"
      strict
      label="Gliederung"
      required
      placeholder="Gliederung suchen"
    />
    <BasicTypeahead
      v-if="!accountId"
      v-model="account"
      :query="accountsSuchen"
      :input-formatter="(result) => result?.email"
      :result-formatter="(result) => result.email"
      strict
      label="Account"
      required
      placeholder="Name oder E-Mail suchen"
    />
    <p class="mb-0 text-slate-600 dark:text-gray-400">
      Wer Zugriff hat, verwaltet Ausschreibungen, Anmeldungen und Personen der Gliederung.
    </p>
  </FormSheet>
</template>
