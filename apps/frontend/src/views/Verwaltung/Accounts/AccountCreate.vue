<script setup lang="ts">
import { CheckIcon } from '@heroicons/vue/24/outline'
import { useMutation } from '@tanstack/vue-query'
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicPassword from '@/components/BasicInputs/BasicPassword.vue'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import Stammdaten, { type IStammdaten } from '@/components/forms/anmeldung/Stammdaten.vue'
import PasswordStrength from '@/components/PasswordStrength.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import { getEnumOptions, roleMapping, type RouterInput } from '@codeanker/api'
import { ValidateForm } from '@codeanker/validation'

const { setTitle } = useRouteTitle()
setTitle('Account anlegen')

const router = useRouter()
const stammdaten = ref<IStammdaten>({ firstname: '', lastname: '', birthday: null, gender: null })
const zugang = ref<{ email: string; password: string; roleId: RouterInput['account']['verwaltungCreate']['data']['roleId'] }>({
  email: '',
  password: '',
  roleId: 'USER',
})

const { mutate: anlegen, isPending } = useMutation({
  mutationFn: () =>
    apiClient.account.verwaltungCreate.mutate({
      // Das Formular verlangt Geburtstag und Geschlecht, bevor es abschickt
      data: {
        ...zugang.value,
        password: zugang.value.roleId === 'USER' ? undefined : zugang.value.password,
        ...stammdaten.value,
        birthday: stammdaten.value.birthday!,
        gender: stammdaten.value.gender!,
      },
    }),
  onSuccess: async ({ id }) => {
    toast.success('Account angelegt')
    await router.push({ name: 'Verwaltung Accountdetails', params: { accountId: id } })
  },
  onError: (error) => toast.error(errorMessage(error, 'Der Account konnte nicht angelegt werden.')),
})
</script>

<template>
  <PageHeader
    title="Account anlegen"
    description="Die Person bekommt eine E-Mail und bestätigt damit ihre Adresse."
  />
  <ValidateForm
    class="flex max-w-3xl flex-col gap-5"
    @submit="anlegen()"
  >
    <Card title="Person">
      <Stammdaten v-model="stammdaten" />
    </Card>
    <Card title="Zugang">
      <div class="grid gap-5 lg:grid-cols-2">
        <BasicInput
          v-model="zugang.email"
          label="E-Mail-Adresse"
          type="email"
          required
        />
        <BasicSelect
          v-model="zugang.roleId"
          label="Rolle"
          required
          :options="getEnumOptions(roleMapping)"
        />
        <p
          v-if="zugang.roleId === 'USER'"
          class="mb-0 text-gray-500 dark:text-gray-400 lg:col-span-2"
        >
          Teilnehmende brauchen kein Passwort. Sie melden sich mit einem Code an, den wir an diese Adresse schicken.
        </p>
        <template v-else>
          <BasicPassword
            v-model="zugang.password"
            label="Passwort"
            required
          />
          <PasswordStrength :password="zugang.password" />
        </template>
      </div>
    </Card>
    <div class="flex justify-end gap-2">
      <Button
        color="outline"
        :to="{ name: 'Verwaltung Alle Accounts' }"
        >Abbrechen</Button
      >
      <Button
        type="submit"
        class="flex items-center"
        :disabled="isPending"
      >
        <CheckIcon class="size-5" />
        <span>Account anlegen</span>
      </Button>
    </div>
  </ValidateForm>
</template>
