<script setup lang="ts">
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon } from '@heroicons/vue/24/outline'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { apiClient } from '@/api'
import { formToPatch } from '@/components/forms/person/personForm'
import AusschreibungKarte from '@/components/oeffentlich/AusschreibungKarte.vue'
import OeffentlicheSeite from '@/components/oeffentlich/OeffentlicheSeite.vue'
import Button from '@/components/UIComponents/Button.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import { loggedInAccount } from '@/composables/useAuthentication'
import { useOeffentlicheAusschreibung } from '@/composables/useOeffentlicheAusschreibung'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import type { RouterInput } from '@codeanker/api'
import { dayjs } from '@codeanker/helpers'
import { ValidateForm } from '@codeanker/validation'
import { antwortAuf, bereiteWeiteresKindVor, useEntwurf } from './schritte/entwurf'
import SchrittKind from './schritte/SchrittKind.vue'
import SchrittKontakte from './schritte/SchrittKontakte.vue'
import SchrittPruefen from './schritte/SchrittPruefen.vue'
import SchrittVerpflegung from './schritte/SchrittVerpflegung.vue'

const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()
const { id, ausschreibung, isError } = useOeffentlicheAusschreibung()

const token = computed(() => (typeof route.query.token === 'string' ? route.query.token : undefined))
const { data: tokenGilt, isLoading: prueftToken } = useQuery({
  queryKey: ['oeffentlich', 'anmeldelink', id, token],
  queryFn: () =>
    apiClient.anmeldungLink.authorize.query({ unterveranstaltungId: id.value, accessToken: token.value! }),
  enabled: computed(() => !!token.value),
  retry: false,
})
/** Warum gerade niemand angemeldet werden kann. Ein gültiger Anmeldelink geht vor. */
const gesperrt = computed(() => {
  if (!ausschreibung.value || tokenGilt.value) return undefined
  const { meldebeginn, meldeschluss, freiePlaetze } = ausschreibung.value
  if (dayjs().isBefore(meldebeginn)) {
    return `Die Anmeldung beginnt am ${dayjs(meldebeginn).format('D. MMMM YYYY')}.`
  }
  if (dayjs().isAfter(meldeschluss)) return `Der Meldeschluss war am ${dayjs(meldeschluss).format('D. MMMM YYYY')}.`
  if (freiePlaetze === 0) return 'Alle Plätze sind vergeben.'
  return undefined
})

const { data: fragen } = useQuery({
  queryKey: ['oeffentlich', 'fragen', id],
  queryFn: () =>
    apiClient.customFields.list.query({
      entity: 'unterveranstaltung',
      entityId: id.value,
      position: 'PUBLIC_ANMELDUNG',
    }),
})

const entwurf = useEntwurf(id.value)
const schritte = computed(() => {
  const vorname = entwurf.value.stammdaten.firstname
  return [
    {
      name: 'Kind',
      titel: 'Wen meldest du an?',
      text: loggedInAccount.value
        ? 'Wähle jemanden aus deinem Profil oder trage eine neue Person ein.'
        : 'Du brauchst etwa fünf Minuten. Ein Konto legen wir dabei gleich mit an.',
      weiter: 'Weiter zur Verpflegung',
    },
    {
      name: 'Verpflegung',
      titel: `Was isst ${vorname}?`,
      text: 'Die Küche plant mit deinen Angaben.',
      weiter: 'Weiter zu Notfallkontakten',
    },
    {
      name: 'Notfallkontakte',
      titel: 'Wen rufen wir im Notfall an?',
      text: `Mindestens eine Person, die wir erreichen, solange ${vorname} unterwegs ist.`,
      weiter: 'Weiter zum Prüfen',
    },
    { name: 'Prüfen und abschicken', titel: 'Stimmt alles?', text: undefined, weiter: 'Verbindlich anmelden' },
  ]
})

// Der Schritt steht in der Adresse, damit die Zurück-Taste des Browsers einen Schritt zurückgeht
const nummer = computed(() => {
  const gewuenscht = Number(route.query.schritt)
  return Number.isInteger(gewuenscht) ? Math.min(Math.max(gewuenscht, 1), entwurf.value.erreicht) : 1
})
const schritt = computed(() => schritte.value[nummer.value - 1])
const geheZu = (ziel: number) => router.push({ query: { ...route.query, schritt: ziel } })

const ueberschrift = ref<HTMLElement>()
watch(nummer, async () => {
  await nextTick()
  window.scrollTo({ top: 0 })
  ueberschrift.value?.focus({ preventScroll: true })
})

const {
  mutate: anmelden,
  isPending,
  error,
  reset,
} = useMutation({
  mutationFn: () => {
    const { personId, bemerkung, antworten, ...form } = entwurf.value
    // Alles Nötige haben die ersten drei Schritte abgefragt, der Server prüft es noch einmal
    const person = formToPatch({ ...form, gliederung: null }, ['person', 'kontakt', 'notfall', 'verpflegung'])
    const data = {
      ...person,
      personId,
      unterveranstaltungId: id.value,
      gliederungId: ausschreibung.value!.gliederung.id,
      comment: bemerkung.trim() || undefined,
    } as RouterInput['anmeldung']['publicCreate']['data']
    return apiClient.anmeldung.publicCreate.mutate({
      token: token.value,
      data,
      customFieldValues: (fragen.value ?? [])
        .map((frage) => ({ fieldId: frage.id, value: antwortAuf(frage, antworten) }))
        .filter(({ value }) => value !== undefined && value !== ''),
    })
  },
  onSuccess: async ({ anmeldungId, accessToken }) => {
    const { email } = entwurf.value.kontakt
    const ausschreibungId = id.value
    await router.replace({
      name: 'Public Anmeldung Foto',
      params: { unterveranstaltungId: ausschreibungId, anmeldungId },
      query: { accessToken },
      state: { angemeldet: email },
    })
    bereiteWeiteresKindVor(ausschreibungId, entwurf.value)
    await queryClient.invalidateQueries()
  },
})

async function weiter() {
  if (nummer.value === schritte.value.length) {
    if (!isPending.value) anmelden()
    return
  }
  const ziel = nummer.value + 1
  entwurf.value.erreicht = Math.max(entwurf.value.erreicht, ziel)
  await geheZu(ziel)
}

const zurueck = () => {
  reset()
  return nummer.value > 1
    ? geheZu(nummer.value - 1)
    : router.push({ name: 'Public Landing', params: { unterveranstaltungId: id.value } })
}
</script>

<template>
  <OeffentlicheSeite
    :gliederung="ausschreibung?.gliederung.name"
    :mobil-ohne-kopf="!!ausschreibung && !gesperrt"
  >
    <template #aktion>
      <RouterLink
        v-if="!loggedInAccount"
        :to="{ name: 'Login', query: { redirect: route.fullPath } }"
        class="font-semibold hover:underline"
        >Ich habe schon ein Konto <span aria-hidden="true">→</span></RouterLink
      >
      <RouterLink
        v-else
        :to="{ name: 'Tickets' }"
        class="font-semibold hover:underline"
        >Meine Tickets <span aria-hidden="true">→</span></RouterLink
      >
    </template>

    <p v-if="isError">Diese Ausschreibung gibt es nicht oder nicht mehr.</p>
    <Loading
      v-else-if="!ausschreibung || prueftToken"
      color="primary"
    />
    <div
      v-else-if="gesperrt"
      class="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_300px]"
    >
      <main class="kasten">
        <h1 class="mb-0 text-[27px] font-[650] leading-[34px] tracking-[-0.02em]">Gerade keine Anmeldung möglich</h1>
        <p class="mb-0">{{ gesperrt }}</p>
        <Button
          color="outline"
          class="self-start"
          :to="{ name: 'Public Landing', params: { unterveranstaltungId: id } }"
          >Zur Veranstaltung</Button
        >
      </main>
      <AusschreibungKarte :ausschreibung="ausschreibung" />
    </div>
    <template v-else>
      <div class="mb-2 flex items-center justify-between lg:hidden">
        <button
          type="button"
          class="-ml-2.5 p-2.5"
          aria-label="Zurück"
          @click="zurueck"
        >
          <ArrowLeftIcon class="size-6" />
        </button>
        <RouterLink
          v-if="nummer === 1 && !loggedInAccount"
          :to="{ name: 'Login', query: { redirect: route.fullPath } }"
          class="link"
          >Ich habe schon ein Konto</RouterLink
        >
        <span class="text-slate-600 dark:text-gray-400">Schritt {{ nummer }} von {{ schritte.length }}</span>
      </div>
      <ol
        aria-label="Schritte"
        class="mb-0 grid grid-cols-4 gap-1.5 max-lg:mb-[18px] lg:gap-2.5"
      >
        <li
          v-for="({ name }, index) in schritte"
          :key="name"
          class="text-[14px]"
          :class="[
            index + 1 === nummer ? 'font-[650]' : 'font-medium',
            { 'text-slate-600 dark:text-gray-400': index >= nummer },
          ]"
          :aria-current="index + 1 === nummer ? 'step' : undefined"
        >
          <span
            class="block h-[5px] rounded-[3px] lg:mb-[7px]"
            :class="index < nummer ? 'bg-primary-700 dark:bg-primary-600' : 'bg-slate-200 dark:bg-slate-700'"
          />
          <span class="max-lg:sr-only">{{ name }}</span>
        </li>
      </ol>

      <div class="flex grow items-start gap-7">
        <main class="kasten min-w-0 grow max-lg:self-stretch">
          <div>
            <h1
              ref="ueberschrift"
              tabindex="-1"
              class="mb-0 text-[27px] font-[650] leading-[34px] tracking-[-0.02em] focus:outline-none"
            >
              {{ schritt.titel }}
            </h1>
            <p
              v-if="schritt.text"
              class="mb-0 text-slate-600 dark:text-gray-400 max-lg:text-[16px]"
            >
              {{ schritt.text }}
            </p>
          </div>
          <ValidateForm
            :key="nummer"
            class="flex grow flex-col gap-5"
            @submit="weiter"
          >
            <SchrittKind
              v-if="nummer === 1"
              v-model="entwurf"
              :veranstaltung-id="ausschreibung.veranstaltungId"
              :beginn="ausschreibung.veranstaltung.beginn"
            />
            <SchrittVerpflegung
              v-else-if="nummer === 2"
              v-model="entwurf"
            />
            <SchrittKontakte
              v-else-if="nummer === 3"
              v-model="entwurf"
              :fragen="fragen ?? []"
            />
            <SchrittPruefen
              v-else
              v-model="entwurf"
              :ausschreibung="ausschreibung"
              :fragen="fragen ?? []"
              @aendern="geheZu"
            />

            <p
              v-if="error"
              role="alert"
              class="mb-0 rounded-lg bg-red-50 px-4 py-3 text-red-800 dark:bg-red-950 dark:text-red-200"
            >
              {{ errorMessage(error, 'Die Anmeldung hat nicht geklappt. Versuche es bitte noch einmal.') }}
            </p>

            <div
              class="flex items-center justify-between gap-3 border-t border-gray-200 bg-white dark:border-gray-700 dark:bg-dark-primary max-lg:sticky max-lg:bottom-0 max-lg:z-10 max-lg:-mx-5 max-lg:mt-auto max-lg:flex-col-reverse max-lg:gap-2.5 max-lg:px-5 max-lg:pb-[max(16px,env(safe-area-inset-bottom))] max-lg:pt-3.5 lg:pt-[18px]"
            >
              <Button
                v-if="nummer > 1"
                color="outline"
                gross
                class="hidden items-center lg:flex"
                @click="zurueck"
              >
                <ArrowLeftIcon class="size-5" />
                <span>Zurück</span>
              </Button>
              <span
                v-if="nummer < schritte.length"
                class="text-slate-600 dark:text-gray-400 lg:mr-auto"
                >Zwischenstand gespeichert</span
              >
              <Button
                type="submit"
                gross
                class="flex items-center justify-center max-lg:w-full"
                :disabled="isPending"
              >
                <CheckIcon
                  v-if="nummer === schritte.length"
                  class="size-5"
                />
                <span>{{ schritt.weiter }}</span>
                <ArrowRightIcon
                  v-if="nummer < schritte.length"
                  class="size-5"
                />
              </Button>
            </div>
          </ValidateForm>
        </main>
        <AusschreibungKarte
          :ausschreibung="ausschreibung"
          class="w-[300px] shrink-0 max-lg:hidden"
        />
      </div>
    </template>
  </OeffentlicheSeite>
</template>

<style scoped lang="scss">
.kasten {
  @apply flex flex-col gap-5;

  @media (min-width: 1024px) {
    @apply rounded-2xl border border-gray-200 bg-white p-[30px] shadow-[0_0_12px_rgba(0,0,0,0.05)] dark:border-gray-700 dark:bg-dark-primary;
  }
}
</style>
