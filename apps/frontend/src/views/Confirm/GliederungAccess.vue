<script setup lang="ts">
import { CheckIcon } from '@heroicons/vue/24/outline'
import { useMutation, useQuery } from '@tanstack/vue-query'
import { useRouteParams } from '@vueuse/router'

import { apiClient } from '@/api'
import KontoSeite from '@/components/LayoutComponents/KontoSeite.vue'
import Button from '@/components/UIComponents/Button.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import UserLogo from '@/components/UIComponents/UserLogo.vue'

const token = useRouteParams<string>('token')

const { data: anfrage, isLoading } = useQuery({
  queryKey: ['requestGliederungAccessValidate', token],
  queryFn: () => apiClient.access.requestGliederungAccessValidate.query({ token: token.value }),
  retry: false,
  // Nach der Entscheidung gilt der Link nicht mehr. Das soll die Bestätigung nicht überdecken.
  refetchOnWindowFocus: false,
})

const {
  mutate: entscheiden,
  data: entscheidung,
  isSuccess,
  isPending,
  isError,
} = useMutation({
  mutationFn: (decision: boolean) =>
    apiClient.access.requestGliederungAdminConfirm.mutate({ token: token.value, decision }),
})
</script>

<template>
  <KontoSeite
    v-if="isLoading"
    title="Einen Moment"
  >
    <Loading class="self-center" />
  </KontoSeite>
  <KontoSeite
    v-else-if="!anfrage"
    title="Der Link gilt nicht mehr"
    description="Über die Anfrage wurde schon entschieden oder die Adresse ist unvollständig."
  />
  <KontoSeite
    v-else-if="isSuccess"
    :title="entscheidung ? 'Zugriff bestätigt' : 'Anfrage abgelehnt'"
    :description="`${anfrage.account.person.firstname} ${anfrage.account.person.lastname} bekommt eine E-Mail dazu.`"
  />
  <KontoSeite
    v-else
    breit
  >
    <section class="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700">
      <div class="flex flex-col gap-3.5 p-5">
        <h1 class="mb-0 text-[16px] font-semibold leading-6">Zugriff bestätigen?</h1>
        <div class="flex items-center gap-3 rounded-xl bg-gray-50 px-4 py-3.5 dark:bg-dark-secondary">
          <UserLogo
            :firstname="anfrage.account.person.firstname"
            :lastname="anfrage.account.person.lastname"
            css-classes="size-11 shrink-0"
          />
          <div class="min-w-0">
            <div class="font-medium">{{ anfrage.account.person.firstname }} {{ anfrage.account.person.lastname }}</div>
            <div class="truncate text-sm text-slate-600 dark:text-gray-400">{{ anfrage.account.email }}</div>
          </div>
        </div>
        <p class="mb-0">
          {{ anfrage.account.person.firstname }} {{ anfrage.account.person.lastname }} möchte für die Gliederung
          <b class="font-semibold">{{ anfrage.gliederung.name }}</b> verantwortlich handeln und darf dann:
        </p>
        <ul class="flex list-disc flex-col gap-1 pl-[22px]">
          <li>Ausschreibungen anlegen und bearbeiten</li>
          <li>Daten eurer Teilnehmenden sehen und ändern</li>
        </ul>
        <p class="mb-0 text-slate-600 dark:text-gray-400">
          Weise die Person vorher auf ihre Pflichten beim Datenschutz hin.
        </p>
        <p
          v-if="isError"
          role="alert"
          class="mb-0 text-danger-600"
        >
          Die Entscheidung konnte nicht gespeichert werden. Versuche es noch einmal.
        </p>
      </div>
      <div
        class="flex flex-wrap justify-between gap-3 border-t border-gray-200 bg-gray-50 px-5 py-3.5 dark:border-gray-700 dark:bg-dark-secondary"
      >
        <Button
          color="outline"
          gross
          :disabled="isPending"
          @click="entscheiden(false)"
          >Ablehnen</Button
        >
        <Button
          class="flex items-center"
          gross
          :disabled="isPending"
          @click="entscheiden(true)"
        >
          <CheckIcon class="size-5" />
          <span>Zugriff bestätigen</span>
        </Button>
      </div>
    </section>
  </KontoSeite>
</template>
