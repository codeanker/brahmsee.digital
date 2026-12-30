<script setup lang="ts">
import {
  ArrowDownTrayIcon,
  EnvelopeIcon,
  MapIcon,
  MapPinIcon,
  PencilSquareIcon,
  ShareIcon,
  TicketIcon,
} from '@heroicons/vue/24/outline'
import { useMutation } from '@tanstack/vue-query'
import { computed, nextTick, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import BasicTextArea from '@/components/BasicInputs/BasicTextArea.vue'
import DokumentKnopf from '@/components/ticket/DokumentKnopf.vue'
import InfoZeile from '@/components/ticket/InfoZeile.vue'
import TicketGross from '@/components/ticket/TicketGross.vue'
import VeranstaltungWahl from '@/components/ticket/VeranstaltungWahl.vue'
import GroesseSheet from '@/components/tshirt/GroesseSheet.vue'
import { tshirtAenderbar, tshirtText } from '@/components/tshirt/groesse'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import FormSheet from '@/components/UIComponents/FormSheet.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { istAktiv, useTickets } from '@/composables/useTickets'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import { offlineBereit } from '@/helpers/serviceWorker'
import { formatZeitraum } from '@/helpers/formatZeitraum'
import { dayjs, formatCurrency } from '@codeanker/helpers'

const { setTitle } = useRouteTitle()
setTitle('Tickets')

const route = useRoute()
const router = useRouter()
const { tickets, isPending, refresh } = useTickets()

const ticket = computed(() => tickets.value.find(({ id }) => id === route.params.anmeldungId) ?? tickets.value.at(0))
const veranstaltungen = computed(() => [
  ...new Map(tickets.value.map(({ veranstaltung }) => [veranstaltung.id, veranstaltung])).values(),
])
const geschwister = computed(() => tickets.value.filter((t) => t.veranstaltung.id === ticket.value?.veranstaltung.id))

function waehleVeranstaltung(id: string) {
  const erstes = tickets.value.find(({ veranstaltung }) => veranstaltung.id === id)
  if (erstes) router.push({ name: 'Tickets', params: { anmeldungId: erstes.id } })
}

/** Fünf Punkte, die über die Tage verteilt sind. Den Rest zeigt das Programm. */
const auszug = computed(() => {
  const punkte = ticket.value?.veranstaltung.programmPunkte ?? []
  if (punkte.length <= 5) return punkte
  return Array.from({ length: 5 }, (_, i) => punkte[Math.round((i * (punkte.length - 1)) / 4)])
})

const adresse = computed(() => {
  const ort = ticket.value?.veranstaltung.ort
  if (!ort?.address) return undefined
  const { street, streetNumber, zip, city } = ort.address
  return `${street} ${streetNumber}, ${zip} ${city}`
})
const routenlink = computed(
  () => adresse.value && `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(adresse.value)}`
)

/** Der Druckdialog speichert auf jedem Gerät auch als PDF, der Dateiname kommt vom Titel der Seite */
async function alsPdf() {
  if (!ticket.value) return
  const vorher = document.title
  document.title = `Ticket ${ticket.value.person.firstname} ${ticket.value.person.lastname}`
  await nextTick()
  window.print()
  document.title = vorher
}

async function teilen() {
  if (!ticket.value) return
  const { person, veranstaltung } = ticket.value
  const ort = veranstaltung.ort ? `, ${veranstaltung.ort.name}` : ''
  const text = `${person.firstname}: ${veranstaltung.name}, ${formatZeitraum(veranstaltung.beginn, veranstaltung.ende)}${ort}`
  try {
    if (navigator.share) return await navigator.share({ title: veranstaltung.name, text })
    await navigator.clipboard.writeText(text)
    toast.success('Die Angaben liegen in der Zwischenablage.')
  } catch (error) {
    // Wer das Teilen abbricht, braucht keine Meldung
    if (!(error instanceof DOMException && error.name === 'AbortError')) {
      toast.error('Teilen ist auf diesem Gerät nicht möglich.')
    }
  }
}

const bemerkung = ref<string>()
const { mutate: bemerkungSpeichern, isPending: speichert } = useMutation({
  mutationFn: () =>
    apiClient.anmeldung.bemerkungPatch.mutate({ anmeldungId: ticket.value!.id, comment: bemerkung.value ?? '' }),
  onSuccess: async () => {
    await refresh()
    bemerkung.value = undefined
    toast.success('Bemerkung gespeichert')
  },
  onError: (error) => toast.error(errorMessage(error, 'Die Bemerkung konnte nicht gespeichert werden.')),
})

const tshirtOffen = ref(false)

const abmeldenOffen = ref(false)
const abmeldenText = computed(() => {
  if (!ticket.value) return ''
  const { person, status, stornoCent } = ticket.value
  // Solange die Gliederung nicht bestätigt hat, ist die Anmeldung nicht verbindlich
  const kosten =
    status === 'BESTAETIGT' && stornoCent > 0
      ? `Nach den Storno-Regeln fallen heute ${formatCurrency(stornoCent / 100)} an.`
      : 'Es entstehen keine Kosten.'
  return `${person.firstname} fährt dann nicht mit und der Platz wird frei. ${kosten}`
})
const { mutate: abmelden, isPending: meldetAb } = useMutation({
  mutationFn: () => apiClient.anmeldung.teilnehmerStorno.mutate({ anmeldungId: ticket.value!.id }),
  onSuccess: () => toast.success(`${ticket.value?.person.firstname} ist abgemeldet.`),
  onError: (error) => toast.error(errorMessage(error, 'Die Abmeldung hat nicht geklappt.')),
  onSettled: refresh,
})
</script>

<template>
  <Loading
    v-if="isPending"
    color="primary"
  />
  <template v-else>
    <h1 :class="ticket ? 'sr-only' : 'mb-2 text-2xl font-bold'">Tickets</h1>
    <template v-if="ticket">
      <VeranstaltungWahl
        :model-value="ticket.veranstaltung.id"
        :veranstaltungen="veranstaltungen"
        @update:model-value="waehleVeranstaltung"
      />
      <div class="mb-[18px] flex items-center justify-between gap-3.5 print:hidden lg:mb-5">
        <nav
          aria-label="Tickets"
          class="flex min-w-0 gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1 dark:bg-slate-800 lg:gap-6 lg:rounded-none lg:border-b lg:border-gray-200 lg:bg-transparent lg:p-0 dark:lg:border-gray-700 dark:lg:bg-transparent"
        >
          <RouterLink
            v-for="{ id, person } in geschwister"
            :key="id"
            :to="{ name: 'Tickets', params: { anmeldungId: id } }"
            :aria-current="id === ticket.id ? 'page' : undefined"
            class="flex h-10 items-center gap-2 whitespace-nowrap rounded-[9px] px-5 text-lg lg:-mb-px lg:h-11 lg:rounded-none lg:border-b-2 lg:px-0.5 lg:text-[15px]"
            :class="
              id === ticket.id
                ? 'bg-white font-[650] dark:bg-slate-950 lg:border-primary-700 lg:bg-transparent lg:text-primary-700 dark:lg:border-primary-400 dark:lg:bg-transparent dark:lg:text-primary-400'
                : 'font-medium text-slate-600 dark:text-gray-400 lg:border-transparent'
            "
          >
            <TicketIcon
              class="hidden size-[18px] lg:block"
              aria-hidden="true"
            />
            {{ person.firstname }}
          </RouterLink>
        </nav>
        <div class="flex shrink-0 gap-2">
          <Button
            color="secondary"
            class="hidden h-[42px] items-center lg:flex"
            @click="alsPdf"
          >
            <ArrowDownTrayIcon class="size-5" />
            <span>Als PDF</span>
          </Button>
          <Button
            color="secondary"
            class="hidden h-[42px] items-center lg:flex"
            @click="teilen"
          >
            <ShareIcon class="size-5" />
            <span>Teilen</span>
          </Button>
          <button
            type="button"
            aria-label="Ticket teilen"
            class="flex size-[46px] items-center justify-center rounded-lg border border-gray-200 dark:border-gray-700 lg:hidden"
            @click="teilen"
          >
            <ShareIcon class="size-5" />
          </button>
        </div>
      </div>

      <TicketGross
        :ticket="ticket"
        class="[print-color-adjust:exact]"
      />
      <p
        v-if="offlineBereit"
        class="mb-0 mt-4 flex items-center gap-2.5 text-slate-600 dark:text-gray-400 print:hidden"
      >
        <ArrowDownTrayIcon
          class="size-[18px] shrink-0"
          aria-hidden="true"
        />
        Auf dem Gerät gespeichert, geht auch ohne Netz
      </p>

      <div class="mt-5 grid grid-cols-1 items-start gap-5 md:grid-cols-2 xl:grid-cols-3">
        <Card
          v-if="auszug.length > 0"
          title="Programm"
        >
          <template #aside>
            <RouterLink
              v-if="istAktiv(ticket)"
              :to="{ name: 'Programm' }"
              class="link font-medium print:hidden"
              >Alles ansehen</RouterLink
            >
          </template>
          <ul>
            <li
              v-for="punkt in auszug"
              :key="punkt.id"
              class="flex gap-3.5 border-t border-gray-200 py-[9px] dark:border-gray-700"
            >
              <span class="w-[74px] shrink-0 font-semibold text-primary-900 dark:text-primary-300">{{
                dayjs(punkt.startingAt).format('dd, HH:mm')
              }}</span>
              <span class="min-w-0 grow font-medium">{{ punkt.name }}</span>
              <span class="text-right text-slate-600 dark:text-gray-400">{{ punkt.location }}</span>
            </li>
          </ul>
        </Card>

        <Card
          v-if="ticket.ausschreibung.packliste.length > 0 || ticket.ausschreibung.documents.length > 0"
          title="Das muss mit"
        >
          <ul
            v-if="ticket.ausschreibung.packliste.length > 0"
            class="mb-3.5 flex list-disc flex-col gap-[7px] pl-5"
          >
            <li
              v-for="eintrag in ticket.ausschreibung.packliste"
              :key="eintrag"
            >
              {{ eintrag }}
            </li>
          </ul>
          <div class="flex flex-wrap gap-2 print:hidden">
            <DokumentKnopf
              v-for="{ id, fileId, name } in ticket.ausschreibung.documents"
              :key="id"
              :file-id="fileId"
              :text="name"
            />
          </div>
        </Card>

        <Card title="Anreise und Kontakt">
          <ul class="flex flex-col gap-3">
            <InfoZeile
              v-if="ticket.ausschreibung.anreise"
              :icon="MapIcon"
              >{{ ticket.ausschreibung.anreise }}</InfoZeile
            >
            <InfoZeile
              v-if="ticket.veranstaltung.ort"
              :icon="MapPinIcon"
              >{{ [ticket.veranstaltung.ort.name, adresse].filter(Boolean).join('\n') }}</InfoZeile
            >
            <InfoZeile
              v-if="ticket.ausschreibung.kontaktEmail"
              :icon="EnvelopeIcon"
              ><a
                :href="`mailto:${ticket.ausschreibung.kontaktEmail}`"
                class="link"
                >{{ ticket.ausschreibung.kontaktEmail }}</a
              ></InfoZeile
            >
          </ul>
          <Button
            v-if="routenlink"
            color="outline"
            class="mt-3.5 inline-flex items-center print:hidden"
            :href="routenlink"
          >
            <MapIcon class="size-[18px]" />
            <span>Route öffnen</span>
          </Button>
        </Card>

        <Card
          title="Deine Anmeldung"
          class="print:hidden"
        >
          <p class="mb-3.5 whitespace-pre-line break-words">
            <span class="block font-medium">Bemerkung</span>
            <span :class="{ 'text-slate-600 dark:text-gray-400': !ticket.comment }">{{
              ticket.comment || 'Keine Bemerkung'
            }}</span>
          </p>
          <p
            v-if="ticket.tshirtAngebot || ticket.tshirtBestellt"
            class="mb-3.5"
          >
            <span class="block font-medium">T-Shirt</span>
            <span :class="{ 'text-slate-600 dark:text-gray-400': !ticket.tshirtBestellt }">{{ tshirtText(ticket) }}</span>
          </p>
          <div class="flex flex-wrap gap-2">
            <Button
              v-if="istAktiv(ticket)"
              color="outline"
              class="flex items-center"
              @click="bemerkung = ticket.comment ?? ''"
            >
              <PencilSquareIcon class="size-[18px]" />
              <span>Bemerkung ändern</span>
            </Button>
            <Button
              v-if="istAktiv(ticket) && tshirtAenderbar(ticket)"
              color="outline"
              @click="tshirtOffen = true"
              >T-Shirt ändern</Button
            >
            <Button
              color="outline"
              :to="{ name: 'Meine Anmeldung', params: { anmeldungId: ticket.id } }"
              >Alle Angaben</Button
            >
            <Button
              v-if="istAktiv(ticket)"
              color="danger-outline"
              :disabled="meldetAb"
              @click="abmeldenOffen = true"
              >{{ ticket.person.firstname }} abmelden</Button
            >
          </div>
        </Card>
      </div>
    </template>
    <p
      v-else
      class="text-slate-600 dark:text-gray-400"
    >
      Sobald du jemanden angemeldet hast, findest du hier das Ticket.
    </p>

    <p class="mb-0 mt-5 text-slate-600 dark:text-gray-400 print:hidden">
      Fehlt eine Anmeldung?
      <RouterLink
        :to="{ name: 'Anmeldung zuordnen' }"
        class="link"
        >Zuordnungscode eingeben</RouterLink
      >
    </p>

    <FormSheet
      v-if="ticket && bemerkung !== undefined"
      title="Bemerkung ändern"
      :description="`Für ${ticket.person.firstname}. Die Gliederung liest sie bei der Anmeldung.`"
      :saving="speichert"
      @submit="bemerkungSpeichern()"
      @close="bemerkung = undefined"
    >
      <BasicTextArea
        v-model="bemerkung"
        label="Bemerkung"
        placeholder="zum Beispiel eine spätere Ankunft"
      />
    </FormSheet>
    <GroesseSheet
      v-if="ticket && tshirtOffen"
      :key="ticket.id"
      :anmeldung="ticket"
      eigene
      @close="tshirtOffen = false"
      @gespeichert="refresh()"
    />
    <ConfirmDialog
      v-model:open="abmeldenOffen"
      :title="`${ticket?.person.firstname} abmelden?`"
      :description="abmeldenText"
      action="Verbindlich abmelden"
      @confirm="abmelden()"
    />
  </template>
</template>
