<script setup lang="ts">
import { useMutation } from '@tanstack/vue-query'
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import Button from '@/components/UIComponents/Button.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { useTickets } from '@/composables/useTickets'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import { ValidateForm } from '@codeanker/validation'

const { setTitle } = useRouteTitle()
setTitle('Anmeldung zuordnen')

const router = useRouter()
const { refresh } = useTickets()
const code = ref('')

const { mutate, isPending } = useMutation({
  mutationFn: () => apiClient.anmeldung.zuordnen.mutate(code.value.trim()),
  onSuccess: async () => {
    toast.success('Die Anmeldung gehört jetzt zu deinem Konto.')
    await refresh()
    await router.push({ name: 'Tickets' })
  },
  onError: (error) =>
    toast.error(errorMessage(error, 'Zu diesem Code gibt es keine Anmeldung. Prüfe bitte, ob er vollständig ist.')),
})
</script>

<template>
  <PageHeader
    title="Anmeldung zuordnen"
    description="Du hast in der E-Mail zu einer Anmeldung einen Code bekommen? Damit erscheint sie bei deinen Tickets."
  />
  <ValidateForm
    class="flex max-w-lg flex-col items-start gap-5"
    @submit="mutate()"
  >
    <BasicInput
      v-model="code"
      class="w-full"
      label="Zuordnungscode"
      placeholder="12345678-abcd-abcd-abcd-1234567890ab"
      required
    />
    <Button
      type="submit"
      :disabled="isPending"
      >Zuordnen</Button
    >
  </ValidateForm>
</template>
