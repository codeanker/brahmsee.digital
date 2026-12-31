<script setup lang="ts">
import { useMutation } from '@tanstack/vue-query'
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicPassword from '@/components/BasicInputs/BasicPassword.vue'
import Button from '@/components/UIComponents/Button.vue'
import { login, reAuthenticate, uebernehmeLogin } from '@/composables/useAuthentication'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import { saveJwt } from '@/helpers/session'
import LoginLayout from '@/layouts/LoginLayout.vue'
import type { RouterOutput } from '@codeanker/api'
import { ValidateForm } from '@codeanker/validation'
import FaktorAbfragen from './faktor/FaktorAbfragen.vue'
import FaktorEinrichten from './faktor/FaktorEinrichten.vue'

const router = useRouter()
const route = useRoute()

const email = ref('')
const password = ref('')

const iscFehler: Record<string, string> = {
  teilnehmend:
    'Mit dieser E-Mail-Adresse gibt es schon ein Konto für Teilnehmende. Melde dich dort mit einem Code an. Zugriff auf eine Gliederung fragst du in deinem Profil an.',
  'adresse-vergeben':
    'Zu dieser E-Mail-Adresse gibt es schon ein Konto mit Passwort. Melde dich damit an, es ist nicht mit dem ISC verbunden.',
  'nicht-aktiv': 'Dein Konto ist nicht aktiv.',
}
const hinweis = ref(typeof route.query.fehler === 'string' ? iscFehler[route.query.fehler] : undefined)

const weiter = () =>
  router.replace(typeof route.query.redirect === 'string' ? route.query.redirect : { name: 'Dashboard' })

// Das ISC schickt das Token im Fragment zurück. Es verschwindet sofort aus der Adresszeile.
const jwt = new URLSearchParams(route.hash.slice(1)).get('jwt')
if (jwt) {
  saveJwt(jwt)
  void reAuthenticate().then((account) => (account ? weiter() : router.replace({ hash: '' })))
}

type Antwort = RouterOutput['authentication']['login']
/** Nach dem Passwort fehlt der zweite Faktor. Er wird abgefragt oder beim ersten Mal eingerichtet. */
const faktor = ref<Exclude<Antwort, { schritt: 'fertig' }>>()

function fertig(antwort: Parameters<typeof uebernehmeLogin>[0]) {
  uebernehmeLogin(antwort)
  void weiter()
}
function vonVorn() {
  password.value = ''
  faktor.value = undefined
}

const {
  mutate: anmelden,
  isPending,
  error,
} = useMutation({
  mutationFn: () => login({ email: email.value.trim(), password: password.value }),
  onMutate: () => (hinweis.value = undefined),
  onSuccess: (antwort) => (antwort.schritt === 'fertig' ? weiter() : (faktor.value = antwort)),
})
</script>

<template>
  <FaktorEinrichten
    v-if="faktor?.schritt === 'einrichten'"
    :ausweis="faktor.ausweis"
    @fertig="fertig"
    @abbrechen="vonVorn"
  />
  <FaktorAbfragen
    v-else-if="faktor?.schritt === 'abfragen'"
    :ausweis="faktor.ausweis"
    :wege="faktor.wege"
    @fertig="fertig"
    @einrichten="faktor = { schritt: 'einrichten', ausweis: $event }"
    @abbrechen="vonVorn"
  />
  <LoginLayout
    v-else
    title="Login für die Verwaltung"
    description="Für alle, die Veranstaltungen oder eine Gliederung verwalten."
  >
    <p
      v-if="error || hinweis"
      role="alert"
      class="mb-0 rounded-lg bg-danger-100 p-[13px] text-center text-[14px] text-danger-700 dark:bg-red-950 dark:text-red-300"
    >
      {{
        error
          ? errorMessage(error, 'Die Anmeldung hat nicht geklappt. Versuche es noch einmal.', ['UNAUTHORIZED', 'FORBIDDEN'])
          : hinweis
      }}
    </p>
    <div class="flex flex-col gap-[13px]">
      <ValidateForm
        class="flex flex-col gap-[13px]"
        @submit="anmelden()"
      >
        <BasicInput
          id="email"
          v-model="email"
          type="email"
          label="E-Mail-Adresse"
          placeholder="name@example.org"
          required
        />
        <!-- Der Link steht rechts neben der Beschriftung, mit der Tabulatortaste kommt er erst nach dem Feld -->
        <div class="relative">
          <BasicPassword
            id="passwort"
            v-model="password"
            label="Passwort"
            placeholder="Passwort"
            required
          />
          <RouterLink
            :to="{ name: 'PasswortReset' }"
            class="link absolute right-0 top-0"
            >Passwort vergessen?</RouterLink
          >
        </div>
        <Button
          type="submit"
          gross
          full
          class="mt-[21px]"
          :disabled="isPending"
          >Anmelden</Button
        >
      </ValidateForm>
      <div class="flex items-center gap-[13px] text-slate-600 dark:text-gray-400">
        <span class="h-px grow bg-gray-200 dark:bg-gray-700" />
        oder anmelden mit
        <span class="h-px grow bg-gray-200 dark:bg-gray-700" />
      </div>
      <a
        href="/api/connect/dlrg/login"
        class="knopf-gross justify-center rounded-lg bg-[#c8040f] font-medium text-white transition hover:bg-[#a8030c]"
        >DLRG ISC</a
      >
    </div>
    <div class="mt-[13px] flex flex-col gap-[13px] text-center text-[13px] text-slate-600 dark:text-gray-400">
      <span>
        Noch kein Konto?
        <RouterLink
          :to="{ name: 'Registrierung' }"
          class="link"
          >Zugriff auf eine Gliederung anfragen</RouterLink
        >
      </span>
      <span>
        Für Teilnehmende und Eltern:
        <RouterLink
          :to="{ name: 'Login' }"
          class="link"
          >Zum Login mit Code</RouterLink
        >
      </span>
    </div>
  </LoginLayout>
</template>
