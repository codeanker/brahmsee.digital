<script setup lang="ts">
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, ClockIcon } from '@heroicons/vue/24/outline'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { apiClient } from '@/api'
import { formToPatch } from '@/components/forms/person/personForm'
import AnmeldeRahmen from '@/components/oeffentlich/AnmeldeRahmen.vue'
import AusschreibungKarte from '@/components/oeffentlich/AusschreibungKarte.vue'
import { anmeldungGesperrt } from '@/components/oeffentlich/marketing'
import Button from '@/components/UIComponents/Button.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import { loggedInAccount } from '@/composables/useAuthentication'
import { useHelleSeite } from '@/composables/useHelleSeite'
import { useOeffentlicheAusschreibung } from '@/composables/useOeffentlicheAusschreibung'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import type { RouterInput } from '@codeanker/api'
import { ValidateForm } from '@codeanker/validation'
import { alsGroesseId } from '@/components/tshirt/groesse'
import { antwortAuf, bereiteWeiteresKindVor, useEntwurf, vorgeschlagenerZeitraum, type Schritt } from './schritte/entwurf'
import SchrittEinsatz from './schritte/SchrittEinsatz.vue'
import SchrittKind from './schritte/SchrittKind.vue'
import SchrittKontakte from './schritte/SchrittKontakte.vue'
import SchrittPruefen from './schritte/SchrittPruefen.vue'
import SchrittVerpflegung from './schritte/SchrittVerpflegung.vue'
import SchrittZeitraum from './schritte/SchrittZeitraum.vue'

const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()
const { id, ausschreibung, isError } = useOeffentlicheAusschreibung()
useHelleSeite(() => ausschreibung.value?.gestaltung.farbwelt)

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
  return anmeldungGesperrt(ausschreibung.value)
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
const crew = computed(() => ausschreibung.value?.type === 'CREW')
type Angaben = { art: Schritt; name: string; titel: string; text?: string; weiter: string }
const pruefen: Angaben = { art: 'pruefen', name: 'Prüfen', titel: 'Stimmt alles?', weiter: 'Verbindlich anmelden' }
/** Die Crew meldet sich selbst an, nennt ihren Zeitraum und was sie mitbringt */
const schritteCrew: Angaben[] = [
  {
    art: 'person',
    name: 'Du',
    titel: 'Wer bist du?',
    text: 'Du brauchst etwa fünf Minuten.',
    weiter: 'Weiter zum Zeitraum',
  },
  {
    art: 'zeitraum',
    name: 'Zeitraum',
    titel: 'Von wann bis wann bist du dabei?',
    text: 'Danach planen wir dein Bett und das Essen.',
    weiter: 'Weiter zur Verpflegung',
  },
  {
    art: 'verpflegung',
    name: 'Verpflegung',
    titel: 'Was isst du?',
    text: 'Die Küche plant mit deinen Angaben.',
    weiter: 'Weiter zum Einsatz',
  },
  {
    art: 'einsatz',
    name: 'Einsatz',
    titel: 'Was bringst du mit?',
    text: 'Diese Angaben sieht nur das Organisationsteam.',
    weiter: 'Weiter zum Prüfen',
  },
  pruefen,
]
const schritte = computed<Angaben[]>(() => {
  if (crew.value) return schritteCrew
  const vorname = entwurf.value.stammdaten.firstname
  return [
    {
      art: 'person',
      name: 'Kind',
      titel: 'Wen meldest du an?',
      text: loggedInAccount.value
        ? 'Wähle jemanden aus deinem Profil oder trage eine neue Person ein.'
        : 'Du brauchst etwa fünf Minuten. Ein Konto legen wir dabei gleich mit an.',
      weiter: 'Weiter zur Verpflegung',
    },
    {
      art: 'verpflegung',
      name: 'Verpflegung',
      titel: `Was isst ${vorname}?`,
      text: 'Die Küche plant mit deinen Angaben.',
      weiter: 'Weiter zu Notfallkontakten',
    },
    {
      art: 'kontakte',
      name: 'Notfallkontakte',
      titel: 'Wen rufen wir im Notfall an?',
      text: `Mindestens eine Person, die wir erreichen, solange ${vorname} unterwegs ist.`,
      weiter: 'Weiter zum Prüfen',
    },
    pruefen,
  ]
})

// Der Schritt steht in der Adresse, damit die Zurück-Taste des Browsers einen Schritt zurückgeht
const nummer = computed(() => {
  const gewuenscht = Number(route.query.schritt)
  if (crew.value && !entwurf.value.zeitraum) return 1
  return Number.isInteger(gewuenscht) ? Math.min(Math.max(gewuenscht, 1), entwurf.value.erreicht, schritte.value.length) : 1
})
const schritt = computed(() => schritte.value[nummer.value - 1]!)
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
    const { personId, bemerkung, antworten, zeitraum, ankunft, unterkunftWunsch, mahlzeitenIds, tshirt, ...form } =
      entwurf.value
    // Alles Nötige haben die Schritte abgefragt, der Server prüft es noch einmal
    const person = formToPatch({ ...form, gliederung: null }, ['person', 'kontakt', 'notfall', 'verpflegung'])
    const data = {
      ...person,
      personId,
      unterveranstaltungId: id.value,
      gliederungId: ausschreibung.value!.gliederung.id,
      comment: bemerkung.trim() || undefined,
      ...(tshirt && ausschreibung.value!.tshirt?.offen && { tshirt: { groesseId: alsGroesseId(tshirt) } }),
      ...(crew.value &&
        zeitraum && {
          anreise: zeitraum.anreise,
          abreise: zeitraum.abreise,
          uebernachtungsTage: zeitraum.naechte,
          mahlzeitenIds,
          ankunft: ankunft || undefined,
          unterkunftWunsch: unterkunftWunsch.trim() || undefined,
        }),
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
  if (crew.value && !entwurf.value.zeitraum) Object.assign(entwurf.value, vorgeschlagenerZeitraum(ausschreibung.value!))
  const ziel = nummer.value + 1
  entwurf.value.erreicht = Math.max(entwurf.value.erreicht, ziel)
  await geheZu(ziel)
}

const zurVeranstaltung = () => router.push({ name: 'Public Landing', params: { unterveranstaltungId: id.value } })
const zurueck = () => {
  reset()
  return nummer.value > 1 ? geheZu(nummer.value - 1) : zurVeranstaltung()
}
</script>

<template>
  <AnmeldeRahmen
    :gestaltung="ausschreibung?.gestaltung"
    :gliederung="ausschreibung?.gliederung.name"
  >
    <template #aktion>
      <RouterLink
        v-if="!loggedInAccount"
        :to="{ name: 'Login', query: { redirect: route.fullPath } }"
        class="shrink-0 font-semibold hover:underline"
        >Ich habe schon ein Konto <span aria-hidden="true">→</span></RouterLink
      >
      <RouterLink
        v-else
        :to="{ name: 'Tickets' }"
        class="shrink-0 font-semibold hover:underline"
        >Meine Tickets <span aria-hidden="true">→</span></RouterLink
      >
    </template>
    <template
      v-if="ausschreibung"
      #kopf
    >
      <button
        type="button"
        class="flex size-11 items-center justify-center rounded-full bg-white"
        aria-label="Zurück"
        @click="gesperrt ? zurVeranstaltung() : zurueck()"
      >
        <ArrowLeftIcon class="size-[22px]" />
      </button>
      <span
        v-if="!gesperrt"
        class="flex h-[34px] items-center rounded-full bg-white px-3.5 text-[15px] font-semibold"
        >Schritt {{ nummer }} von {{ schritte.length }}</span
      >
    </template>
    <template
      v-if="ausschreibung"
      #seite
    >
      <AusschreibungKarte :ausschreibung="ausschreibung" />
    </template>

    <p
      v-if="isError"
      class="mb-0"
    >
      Diese Ausschreibung gibt es nicht oder nicht mehr.
    </p>
    <Loading
      v-else-if="!ausschreibung || prueftToken"
      color="primary"
    />
    <div
      v-else-if="gesperrt"
      class="flex flex-wrap gap-[18px] pb-5 md:rounded-[14px] md:border md:border-gray-200 md:p-[22px]"
    >
      <span class="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary-100 text-primary-700">
        <ClockIcon class="size-6" />
      </span>
      <div class="flex min-w-0 grow basis-[260px] flex-col gap-2">
        <h1 class="mb-0 text-[22px] font-[650] leading-[29px] tracking-[-0.015em]">Gerade keine Anmeldung möglich</h1>
        <p class="mb-0 text-[15px] leading-[23px]">{{ gesperrt }}</p>
        <Button
          color="outline"
          class="mt-1.5 self-start"
          :to="{ name: 'Public Landing', params: { unterveranstaltungId: id } }"
          >Zur Veranstaltung</Button
        >
      </div>
    </div>
    <template v-else>
      <ol
        aria-label="Schritte"
        class="mb-0 grid auto-cols-fr grid-flow-col gap-1.5 max-md:order-first md:mb-1.5 md:gap-2.5"
      >
        <li
          v-for="({ name }, index) in schritte"
          :key="name"
          class="min-w-0 text-[14px]"
          :class="[index + 1 === nummer ? 'font-[650]' : 'font-medium', { 'text-gray-600': index >= nummer }]"
          :aria-current="index + 1 === nummer ? 'step' : undefined"
        >
          <span
            class="block h-[5px] rounded-[3px] md:mb-[7px]"
            :class="index < nummer ? 'bg-primary-700' : 'bg-gray-200'"
          />
          <span class="max-md:sr-only md:block md:truncate">{{ name }}</span>
        </li>
      </ol>

      <div>
        <h1
          ref="ueberschrift"
          tabindex="-1"
          class="mb-0 break-words text-[27px] font-[650] leading-[34px] tracking-[-0.02em] focus:outline-none"
        >
          {{ schritt.titel }}
        </h1>
        <p
          v-if="schritt.text"
          class="mb-0 text-[15px] text-gray-600 max-md:text-[16px] max-md:leading-[24px]"
        >
          {{ schritt.text }}
        </p>
        <RouterLink
          v-if="nummer === 1 && !loggedInAccount"
          :to="{ name: 'Login', query: { redirect: route.fullPath } }"
          class="link mt-1 inline-block py-1 md:hidden"
          >Ich habe schon ein Konto</RouterLink
        >
      </div>
      <ValidateForm
        :key="nummer"
        class="flex grow flex-col gap-5"
        @submit="weiter"
      >
        <SchrittKind
          v-if="schritt.art === 'person'"
          v-model="entwurf"
          :crew="crew"
          :veranstaltung-id="ausschreibung.veranstaltungId"
          :beginn="ausschreibung.veranstaltung.beginn"
        />
        <SchrittZeitraum
          v-else-if="schritt.art === 'zeitraum'"
          v-model="entwurf"
          :ausschreibung="ausschreibung"
        />
        <SchrittEinsatz
          v-else-if="schritt.art === 'einsatz'"
          v-model="entwurf"
          :fragen="fragen ?? []"
          :tshirt="ausschreibung.tshirt"
        />
        <SchrittVerpflegung
          v-else-if="schritt.art === 'verpflegung'"
          v-model="entwurf"
          :crew="crew"
          :mahlzeiten="ausschreibung.mahlzeiten"
        />
        <SchrittKontakte
          v-else-if="schritt.art === 'kontakte'"
          v-model="entwurf"
          :tshirt="ausschreibung.tshirt"
          :fragen="fragen ?? []"
        />
        <SchrittPruefen
          v-else
          v-model="entwurf"
          :ausschreibung="ausschreibung"
          :fragen="fragen ?? []"
          :schritte="schritte.map(({ art }) => art)"
          @aendern="geheZu"
        />

        <p
          v-if="error"
          role="alert"
          class="mb-0 rounded-lg bg-red-50 px-4 py-3 text-red-800"
        >
          {{ errorMessage(error, 'Die Anmeldung hat nicht geklappt. Versuche es bitte noch einmal.') }}
        </p>

        <div
          class="flex items-center justify-between gap-3 border-t border-gray-200 bg-white max-md:sticky max-md:bottom-0 max-md:z-10 max-md:-mx-5 max-md:mt-auto max-md:flex-col-reverse max-md:gap-2.5 max-md:px-5 max-md:pb-[max(16px,env(safe-area-inset-bottom))] max-md:pt-3.5 md:pt-[18px]"
        >
          <Button
            v-if="nummer > 1"
            color="outline"
            gross
            class="hidden items-center md:flex"
            @click="zurueck"
          >
            <ArrowLeftIcon class="size-5" />
            <span>Zurück</span>
          </Button>
          <span
            v-if="nummer < schritte.length"
            class="text-gray-600 md:mr-auto"
            >Zwischenstand gespeichert</span
          >
          <Button
            type="submit"
            gross
            class="flex items-center justify-center max-md:w-full md:ml-auto"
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
    </template>
  </AnmeldeRahmen>
</template>
