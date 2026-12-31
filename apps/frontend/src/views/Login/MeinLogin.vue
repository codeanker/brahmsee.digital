<script setup lang="ts">
import { EnvelopeIcon } from '@heroicons/vue/24/outline'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import { loggedInAccount } from '@/composables/useAuthentication'
import { useRouteTitle } from '@/composables/useRouteTitle'
import LoginZeile from '@/views/Verwaltung/Accounts/LoginZeile.vue'
import { formatDate } from '@codeanker/helpers'
import FaktorDialog from './faktor/FaktorDialog.vue'
import { kannPasskey } from './faktor/passkey'

const { setTitle } = useRouteTitle()
setTitle('Mein Login')

const queryClient = useQueryClient()
const { data: login } = useQuery({
  meta: { seite: true },
  queryKey: ['account', 'faktor'],
  queryFn: () => apiClient.account.faktorGet.query(),
})

const wege = computed(() =>
  [
    { was: 'APP' as const, name: 'App mit Code', fehlt: 'Eine App auf deinem Smartphone zeigt alle 30 Sekunden einen neuen Code.' },
    { was: 'PASSKEY' as const, name: 'Passkey', fehlt: 'Du bestätigst mit Fingerabdruck, Gesicht oder der PIN deines Geräts.' },
  ].map((weg) => {
    const seit = login.value?.faktoren.find(({ art }) => art === weg.was)?.createdAt
    return {
      ...weg,
      text: seit ? `Eingerichtet am ${formatDate(seit)}` : weg.fehlt,
      aktion: seit ? 'Neu einrichten' : 'Einrichten',
      geht: weg.was === 'APP' || kannPasskey,
    }
  })
)

const offen = ref<'APP' | 'PASSKEY' | 'CODES'>()
async function schliessen(geaendert: boolean) {
  offen.value = undefined
  if (geaendert) await queryClient.invalidateQueries({ queryKey: ['account', 'faktor'] })
}

const { mutate: linkSenden, isPending: sendet } = useMutation({
  mutationFn: () => apiClient.account.requestPasswordReset.mutate({ email: loggedInAccount.value!.email }),
  onSuccess: () => toast.success(`Link an ${loggedInAccount.value?.email} verschickt`),
  onError: () => toast.error('Der Link konnte nicht verschickt werden.'),
})
</script>

<template>
  <template v-if="login">
    <PageHeader
      title="Mein Login"
      :description="loggedInAccount?.email"
    />
    <Card
      v-if="!login.mitPasswort || login.faktoren.length === 0"
      title="Zweiter Faktor"
      class="max-w-3xl"
    >
      <p class="mb-0 text-slate-600 dark:text-gray-400">
        {{
          login.mitPasswort
            ? 'Du richtest ihn ein, sobald du dich das nächste Mal mit deinem Passwort anmeldest.'
            : 'Du meldest dich über das ISC an. Einen zweiten Faktor braucht nur der Login mit Passwort.'
        }}
      </p>
    </Card>
    <div
      v-else
      class="grid grid-cols-1 items-start gap-5 xl:grid-cols-detail"
    >
      <Card
        title="Zweiter Faktor"
        description="Beim Login mit Passwort reicht einer der beiden Wege."
      >
        <ul class="mb-0 list-none pl-0">
          <LoginZeile
            v-for="{ was, name, text, aktion, geht } in wege"
            :key="was"
            :name="name"
            :text="text"
          >
            <Button
              v-if="geht"
              color="outline"
              klein
              :aria-label="`${name}: ${aktion}`"
              @click="offen = was"
              >{{ aktion }}</Button
            >
          </LoginZeile>
          <LoginZeile
            name="Wiederherstellungscodes"
            :text="`Noch ${login.codes} von 8 Codes unbenutzt. Neue Codes ersetzen die bisherigen.`"
          >
            <Button
              color="outline"
              klein
              @click="offen = 'CODES'"
              >Neue Codes erzeugen</Button
            >
          </LoginZeile>
        </ul>
      </Card>
      <Card title="Passwort">
        <p class="mb-3 text-slate-600 dark:text-gray-400">
          Du bekommst eine E-Mail mit einem Link und vergibst dort ein neues Passwort.
        </p>
        <Button
          color="outline"
          class="inline-flex items-center"
          :disabled="sendet"
          @click="linkSenden()"
        >
          <EnvelopeIcon class="size-5" />
          <span>Link senden</span>
        </Button>
      </Card>
    </div>
    <FaktorDialog
      v-if="offen"
      :was="offen"
      @close="schliessen"
    />
  </template>
</template>
