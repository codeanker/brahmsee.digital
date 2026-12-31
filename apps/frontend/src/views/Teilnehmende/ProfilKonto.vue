<script setup lang="ts">
import { ArrowRightOnRectangleIcon, EnvelopeIcon, KeyIcon, TrashIcon } from '@heroicons/vue/24/outline'
import { useMutation } from '@tanstack/vue-query'
import { ref } from 'vue'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import KleinerSchalter from '@/components/BasicInputs/KleinerSchalter.vue'
import DarkModeSwitch from '@/components/DarkModeSwitch.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import FormDialog from '@/components/UIComponents/FormDialog.vue'
import { loggedInAccount, logout, reAuthenticate } from '@/composables/useAuthentication'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import { queryClient } from '@/queryClient'

/** Erst die neue Adresse, dann der Code, den wir dorthin schicken */
const wechsel = ref<{ email: string; code: string; codeVerschickt: boolean }>()

const { mutate: emailAendern, isPending } = useMutation({
  mutationFn: async ({ email, code, codeVerschickt }: { email: string; code: string; codeVerschickt: boolean }) => {
    if (!codeVerschickt) {
      await apiClient.account.emailCodeAnfordern.mutate({ email })
      return false
    }
    await apiClient.account.emailAendern.mutate({ email, code: code.trim() })
    return true
  },
  onSuccess: async (geaendert) => {
    if (!geaendert) {
      if (wechsel.value) wechsel.value.codeVerschickt = true
      return
    }
    wechsel.value = undefined
    await Promise.all([reAuthenticate(), queryClient.invalidateQueries({ queryKey: ['person'] })])
    toast.success('Deine neue E-Mail-Adresse gilt ab sofort.')
  },
  onError: (error) => toast.error(errorMessage(error, 'Das hat nicht geklappt. Prüfe bitte deine Eingabe.')),
})

const { mutate: benachrichtigen, isPending: stelltUm } = useMutation({
  mutationFn: (aktiv: boolean) => apiClient.account.benachrichtigungen.mutate({ aktiv }),
  onSuccess: async (_, aktiv) => {
    await reAuthenticate()
    toast.success(aktiv ? 'Du bekommst wieder alle E-Mails.' : 'Du bekommst nur noch E-Mails, die du brauchst, z.B. bei einer Absage.')
  },
  onError: (error) => toast.error(errorMessage(error, 'Die Einstellung konnte nicht gespeichert werden.')),
})

const { mutate: loeschen } = useMutation({
  mutationFn: () => apiClient.account.loeschen.mutate(),
  onSuccess: async () => {
    await logout()
    toast.success('Dein Konto ist gelöscht.')
  },
  onError: (error) => toast.error(errorMessage(error, 'Dein Konto konnte nicht gelöscht werden.')),
})
</script>

<template>
  <Card title="Konto">
    <dl class="mb-3.5 rounded-lg bg-slate-50 px-3 py-2.5 dark:bg-slate-800">
      <dt class="font-medium">E-Mail</dt>
      <dd class="mb-0 break-words">{{ loggedInAccount?.email }}</dd>
    </dl>
    <div
      v-if="loggedInAccount?.zugang === 'TEILNEHMEND'"
      class="mb-3.5 flex items-center gap-3.5"
    >
      <KleinerSchalter
        :model-value="loggedInAccount.benachrichtigungen"
        label="Benachrichtigungen"
        :disabled="stelltUm"
        @update:model-value="(aktiv) => benachrichtigen(aktiv)"
      />
      <span class="min-w-0">
        <span class="block font-medium">Benachrichtigungen</span>
        <span class="block text-sm text-slate-600 dark:text-gray-400">Bei Bestätigung und Änderungen am Programm</span>
      </span>
    </div>
    <div class="mb-3.5 flex min-h-11 items-center gap-3.5 font-medium lg:hidden">
      <DarkModeSwitch />
      Dunkle Ansicht
    </div>
    <div class="flex flex-col items-start gap-2">
      <template v-if="loggedInAccount?.zugang === 'TEILNEHMEND'">
        <Button
          color="outline"
          class="flex items-center"
          @click="wechsel = { email: '', code: '', codeVerschickt: false }"
        >
          <EnvelopeIcon class="size-[18px]" />
          <span>E-Mail ändern</span>
        </Button>
        <ConfirmDialog
          title="Konto löschen?"
          description="Deine Tickets siehst du danach nicht mehr. Bestehende Anmeldungen bleiben bei der Gliederung und gelten weiter. Willst du absagen, melde dein Kind vorher beim Ticket ab."
          action="Konto löschen"
          @confirm="loeschen()"
        >
          <Button
            color="danger-outline"
            class="flex items-center"
          >
            <TrashIcon class="size-[18px]" />
            <span>Konto löschen</span>
          </Button>
        </ConfirmDialog>
      </template>
      <Button
        color="outline"
        class="flex items-center lg:hidden"
        @click="logout()"
      >
        <ArrowRightOnRectangleIcon class="size-[18px]" />
        <span>Abmelden</span>
      </Button>
    </div>
  </Card>

  <Card
    v-if="loggedInAccount?.zugang === 'TEILNEHMEND'"
    title="Ich organisiere mit"
  >
    <p class="mb-3.5 text-slate-600 dark:text-gray-400">
      Du hilfst in einer Gliederung? Frage hier den Zugriff an. Die Gliederung bestätigt ihn.
    </p>
    <Button
      color="outline"
      class="inline-flex items-center"
      :to="{ name: 'Gliederungsanfrage' }"
    >
      <KeyIcon class="size-[18px]" />
      <span>Zugriff anfragen</span>
    </Button>
  </Card>

  <FormDialog
    v-if="wechsel"
    title="E-Mail ändern"
    :description="
      wechsel.codeVerschickt
        ? `Wir haben einen Code an ${wechsel.email} geschickt. Kommt nichts an, gehört die Adresse vielleicht schon zu einem anderen Konto.`
        : 'Codes für den Login und Nachrichten zu deinen Anmeldungen gehen danach an die neue Adresse.'
    "
    :action="wechsel.codeVerschickt ? 'Bestätigen' : 'Code senden'"
    :saving="isPending"
    @submit="emailAendern(wechsel)"
    @close="wechsel = undefined"
  >
    <BasicInput
      v-if="!wechsel.codeVerschickt"
      v-model="wechsel.email"
      type="email"
      label="Neue E-Mail-Adresse"
      required
    />
    <BasicInput
      v-else
      v-model="wechsel.code"
      label="Code"
      placeholder="6 Ziffern"
      required
    />
  </FormDialog>
</template>
