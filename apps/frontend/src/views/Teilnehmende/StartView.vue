<script setup lang="ts">
import {
  ArrowUpTrayIcon,
  ChevronRightIcon,
  ClockIcon,
  DocumentCurrencyEuroIcon,
  EnvelopeIcon,
  MapIcon,
  PlusIcon,
  TruckIcon,
  UserIcon,
} from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'
import { useLocalStorage } from '@vueuse/core'
import { computed } from 'vue'

import { apiClient } from '@/api'
import DokumentKnopf from '@/components/ticket/DokumentKnopf.vue'
import InfoZeile from '@/components/ticket/InfoZeile.vue'
import TicketKlein from '@/components/ticket/TicketKlein.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import { useAssets } from '@/composables/useAssets'
import { loggedInAccount } from '@/composables/useAuthentication'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { useTickets } from '@/composables/useTickets'
import { formatZeitraum } from '@/helpers/formatZeitraum'
import { dayjs } from '@codeanker/helpers'

const { setTitle } = useRouteTitle()
setTitle('Start')

const { logo } = useAssets()
const { veranstaltungen, weitere, isPending } = useTickets()

// Belege und Reisekosten gibt es nur für die Crew
const { data: belege } = useQuery({
  queryKey: ['finanzen', 'eigene'],
  queryFn: () => apiClient.finanzen.eigeneBelege.query(),
})
const inCrew = computed(() => !!belege.value && belege.value.veranstaltungen.length > 0)
const crewLinks = computed(() => [
  ...(belege.value?.formularId
    ? [{ text: 'Reisekosten abrechnen', icon: TruckIcon, to: { name: 'Reisekosten Formular', params: { freigabeId: belege.value.formularId } } }]
    : []),
  { text: 'Meine Belege', icon: DocumentCurrencyEuroIcon, to: { name: 'Meine Belege' } },
])

const naechste = computed(() => veranstaltungen.value.at(0))
const ausschreibung = computed(() => naechste.value?.tickets[0].ausschreibung)
const gruss = computed(() => `Moin, ${loggedInAccount.value?.person.firstname}`)

const tageBis = computed(() =>
  naechste.value ? dayjs(naechste.value.veranstaltung.beginn).startOf('day').diff(dayjs().startOf('day'), 'day') : 0
)
const countdown = computed(() => {
  if (tageBis.value < 0) return { text: 'Schöne Zeit!', dazu: 'Die Veranstaltung läuft gerade' }
  const dazu = naechste.value?.veranstaltung.ort?.name.includes('Brahmsee') ? 'bis zum Brahmsee' : 'bis zur Abfahrt'
  if (tageBis.value === 0) return { text: 'Heute geht es los', dazu: naechste.value?.veranstaltung.name }
  return { text: tageBis.value === 1 ? 'Noch 1 Tag' : `Noch ${tageBis.value} Tage`, dazu }
})

// Was abgehakt ist, merkt sich nur dieses Gerät. Für die Gliederung hat es keine Bedeutung.
const abgehakt = useLocalStorage<string[]>('vor-der-abfahrt', [])
const dokumente = computed(() => [
  ...new Map(naechste.value?.tickets.flatMap((t) => t.ausschreibung.documents.map((d) => [d.id, d]))).values(),
])

function anmeldungHinweis(meldebeginn: Date) {
  const beginn = dayjs(meldebeginn)
  if (beginn.isBefore(dayjs())) return 'Anmeldung läuft'
  return `Anmeldung ab ${beginn.format(beginn.isSame(dayjs(), 'year') ? 'MMMM' : 'MMMM YYYY')}`
}
</script>

<template>
  <Loading
    v-if="isPending"
    color="primary"
  />
  <template v-else>
    <!-- Smartphone -->
    <div class="mb-[18px] flex items-center justify-between lg:hidden">
      <div>
        <p
          v-if="naechste"
          class="mb-0 text-base leading-6 text-gray-600 dark:text-gray-400"
        >
          {{ countdown.text }}<template v-if="tageBis > 0">{{ ' ' + countdown.dazu }}</template>
        </p>
        <h1 class="mb-0 text-[28px] font-[650] leading-9 tracking-tight">{{ gruss }}</h1>
      </div>
      <img
        :src="logo"
        alt="Dilly, das Maskottchen"
        class="size-[58px]"
      />
    </div>
    <PageHeader
      class="hidden lg:flex"
      :title="gruss"
      :description="naechste ? 'Das steht als Nächstes an.' : 'Du hast gerade keine Anmeldung für eine Veranstaltung.'"
    >
      <Button
        v-if="ausschreibung?.offen"
        class="flex items-center"
        :to="{ name: 'Public Anmeldung', params: { unterveranstaltungId: ausschreibung.id } }"
      >
        <PlusIcon class="size-5" />
        <span>Weiteres Kind anmelden</span>
      </Button>
    </PageHeader>

    <div
      class="grid grid-cols-1 items-start gap-5"
      :class="{ 'lg:grid-cols-[minmax(0,1fr)_300px]': naechste }"
    >
      <div class="flex min-w-0 flex-col gap-5">
        <section
          v-for="{ veranstaltung, tickets } in veranstaltungen"
          :key="veranstaltung.id"
          class="karte-breit"
          :aria-label="veranstaltung.name"
        >
          <div class="mb-3 flex items-start justify-between gap-3 lg:mb-3.5">
            <div>
              <h2 class="mb-0 text-lg font-semibold lg:mb-1">{{ veranstaltung.name }}</h2>
              <p class="mb-0 text-gray-600 dark:text-gray-400">
                {{ formatZeitraum(veranstaltung.beginn, veranstaltung.ende, false)
                }}<template v-if="veranstaltung.ort">, {{ veranstaltung.ort.name }}</template>
              </p>
            </div>
            <RouterLink
              :to="{ name: 'Tickets', params: { anmeldungId: tickets[0].id } }"
              class="link hidden shrink-0 font-medium lg:block"
              >Alle Tickets</RouterLink
            >
          </div>
          <div class="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:gap-3.5">
            <TicketKlein
              v-for="ticket in tickets"
              :key="ticket.id"
              :ticket="ticket"
              class="max-sm:basis-auto"
            />
          </div>
        </section>
        <p
          v-if="!naechste"
          class="mb-0 text-gray-600 dark:text-gray-400 lg:hidden"
        >
          Du hast gerade keine Anmeldung für eine Veranstaltung.
        </p>

        <section
          v-if="naechste && (naechste.veranstaltung.fotoAbfragen || dokumente.length > 0)"
          class="karte-breit"
          aria-label="Vor der Abfahrt"
        >
          <h2 class="mb-1 text-lg font-semibold lg:mb-3.5">Vor der Abfahrt</h2>
          <ul class="[&>li]:flex [&>li]:min-h-[52px] [&>li]:items-center [&>li]:gap-3.5 [&>li]:py-1.5 [&>li]:border-b [&>li]:border-gray-200 [&>li]:text-base dark:[&>li]:border-gray-700 lg:[&>li]:border-b-0 lg:[&>li]:border-t">
            <li
              v-for="{ person } in naechste.veranstaltung.fotoAbfragen ? naechste.tickets : []"
              :key="person.id"
            >
              <input
                :id="`foto-${person.id}`"
                type="checkbox"
                class="size-5"
                :checked="person.photoId !== null"
                tabindex="-1"
                aria-readonly="true"
                @click.prevent
              />
              <label
                :for="`foto-${person.id}`"
                class="grow"
                >Foto von {{ person.firstname }} hochladen</label
              >
              <Button
                v-if="person.photoId === null"
                color="outline"
                class="inline-flex shrink-0 items-center"
                :to="{ name: 'Profil', params: { personId: person.id } }"
                :aria-label="`Foto von ${person.firstname} hochladen`"
              >
                <ArrowUpTrayIcon class="size-[18px]" />
                <span class="max-lg:hidden">Hochladen</span>
              </Button>
            </li>
            <li
              v-for="dokument in dokumente"
              :key="dokument.id"
            >
              <input
                :id="dokument.id"
                v-model="abgehakt"
                type="checkbox"
                class="size-5"
                :value="dokument.id"
              />
              <label
                :for="dokument.id"
                class="grow"
                >{{ dokument.description || `${dokument.name} lesen` }}</label
              >
              <DokumentKnopf
                :file-id="dokument.fileId"
                :name="dokument.name"
                text="PDF öffnen"
                kompakt
              />
            </li>
          </ul>
        </section>

        <div
          v-if="ausschreibung?.anreise"
          class="flex items-center gap-3.5 rounded-[14px] border border-gray-200 px-4 py-3.5 text-base dark:border-gray-700 lg:hidden"
        >
          <MapIcon class="size-6 shrink-0 text-primary-700 dark:text-primary-400" />
          <span class="whitespace-pre-line">{{ ausschreibung.anreise }}</span>
        </div>

        <Button
          v-if="ausschreibung?.offen"
          color="secondary"
          class="flex items-center lg:hidden"
          full
          :to="{ name: 'Public Anmeldung', params: { unterveranstaltungId: ausschreibung.id } }"
        >
          <PlusIcon class="size-5" />
          <span>Weiteres Kind anmelden</span>
        </Button>

        <section
          v-if="inCrew"
          class="karte-breit"
          aria-label="Für die Crew"
        >
          <h2 class="mb-1 text-lg font-semibold lg:mb-3.5">Für die Crew</h2>
          <RouterLink
            v-for="{ text, icon, to } in crewLinks"
            :key="text"
            :to="to"
            class="flex min-h-[52px] items-center gap-3.5 border-b border-gray-200 py-1.5 text-base dark:border-gray-700 lg:border-b-0 lg:border-t"
          >
            <component
              :is="icon"
              class="size-6 shrink-0 text-primary-700 dark:text-primary-400"
              aria-hidden="true"
            />
            <span class="grow">{{ text }}</span>
            <ChevronRightIcon class="size-5 shrink-0" />
          </RouterLink>
        </section>

        <section
          v-if="weitere.length > 0"
          class="karte-breit"
          aria-label="Weitere Veranstaltungen"
        >
          <h2 class="mb-3.5 text-lg font-semibold">Weitere Veranstaltungen</h2>
          <RouterLink
            v-for="{ id, meldebeginn, gliederung, veranstaltung } in weitere"
            :key="id"
            :to="{ name: 'Public Landing', params: { unterveranstaltungId: id } }"
            class="flex items-center gap-4 border-t border-gray-200 py-3 dark:border-gray-700"
          >
            <span class="h-[52px] w-16 shrink-0 rounded-lg bg-public bg-cover bg-center" />
            <span class="min-w-0 grow">
              <b class="block font-semibold">{{ veranstaltung.name }}</b>
              <span class="text-gray-600 dark:text-gray-400">
                {{ formatZeitraum(veranstaltung.beginn, veranstaltung.ende, false) }}, {{ gliederung.name }},
                {{ anmeldungHinweis(meldebeginn) }}
              </span>
            </span>
            <ChevronRightIcon class="size-5 shrink-0" />
          </RouterLink>
        </section>
      </div>

      <div
        v-if="naechste && ausschreibung"
        class="flex flex-col gap-5"
      >
        <div class="hidden items-center gap-[18px] rounded-xl bg-primary-900 p-[22px] text-white lg:flex">
          <img
            :src="logo"
            alt="Dilly, das Maskottchen"
            class="size-[76px]"
          />
          <p class="mb-0">
            <b class="block whitespace-nowrap text-[23px] font-[650] leading-8">{{ countdown.text }}</b>
            <span class="text-primary-100">{{ countdown.dazu }}</span>
          </p>
        </div>
        <Card
          v-if="ausschreibung.anreise || ausschreibung.rueckreise"
          title="Anreise"
          class="max-lg:hidden"
        >
          <ul class="flex flex-col gap-3">
            <InfoZeile
              v-if="ausschreibung.anreise"
              :icon="MapIcon"
              >{{ ausschreibung.anreise }}</InfoZeile
            >
            <InfoZeile
              v-if="ausschreibung.rueckreise"
              :icon="ClockIcon"
              >{{ ausschreibung.rueckreise }}</InfoZeile
            >
          </ul>
        </Card>
        <Card title="Kontakt">
          <ul class="flex flex-col gap-3">
            <InfoZeile :icon="UserIcon">{{
              [ausschreibung.kontaktName, ausschreibung.gliederung].filter(Boolean).join(', ')
            }}</InfoZeile>
            <InfoZeile
              v-if="ausschreibung.kontaktEmail"
              :icon="EnvelopeIcon"
              ><a
                :href="`mailto:${ausschreibung.kontaktEmail}`"
                class="link"
                >{{ ausschreibung.kontaktEmail }}</a
              ></InfoZeile
            >
          </ul>
        </Card>
      </div>
    </div>
  </template>
</template>
