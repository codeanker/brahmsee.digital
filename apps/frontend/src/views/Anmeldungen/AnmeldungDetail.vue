<script setup lang="ts">
import {
  CalendarDaysIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EnvelopeIcon,
  MapPinIcon,
  PaperAirplaneIcon,
  PencilSquareIcon,
  PhoneIcon,
  UserIcon,
} from '@heroicons/vue/24/outline'
import { useMutation } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import ActionMenu from '@/components/UIComponents/ActionMenu.vue'
import Alert from '@/components/UIComponents/Alert.vue'
import AvatarEditModal from '@/components/UIComponents/AvatarEditModal.vue'
import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import UserLogo from '@/components/UIComponents/UserLogo.vue'
import { anmeldungRoute, useAnmeldung } from '@/composables/useAnmeldung'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { formatAge } from '@/helpers/formatAge'
import type { StatusColors } from '@/helpers/getAnmeldungStatusColors'
import { formatZeitraum } from '@/helpers/formatZeitraum'
import {
  AnmeldungStatusMapping,
  EssgewohnheitMapping,
  NahrungsmittelIntoleranzMapping,
  type AnmeldungStatus,
} from '@codeanker/api'
import { dayjs, formatCurrency } from '@codeanker/helpers'
import AnmeldungBearbeiten, { type Bereich } from './AnmeldungBearbeiten.vue'
import AnmeldungVerlauf from './AnmeldungVerlauf.vue'
import MahlzeitenTabelle from './MahlzeitenTabelle.vue'

const { setTitle } = useRouteTitle()
setTitle('Anmeldung')

const { scope, anmeldung, error, refresh } = useAnmeldung()

const statusColors: Record<AnmeldungStatus, StatusColors> = {
  OFFEN: 'warning',
  BESTAETIGT: 'secondary',
  STORNIERT: 'muted',
  ABGELEHNT: 'danger',
}

const name = computed(() => `${anmeldung.value?.person.firstname} ${anmeldung.value?.person.lastname}`)
const veranstaltung = computed(() => anmeldung.value?.unterveranstaltung.veranstaltung)

const verpflegung = computed(() => {
  if (!anmeldung.value) return ''
  const { essgewohnheit, nahrungsmittelIntoleranzen, weitereIntoleranzen } = anmeldung.value.person
  const ohne = [...nahrungsmittelIntoleranzen.map((i) => NahrungsmittelIntoleranzMapping[i].human), ...weitereIntoleranzen]
  const gewohnheit = essgewohnheit ? EssgewohnheitMapping[essgewohnheit].human : 'Essgewohnheit unbekannt'
  return ohne.length > 0 ? `${gewohnheit}, verträgt nicht: ${ohne.join(', ')}` : gewohnheit
})

const felder = computed(() =>
  [...(anmeldung.value?.customFieldValues ?? [])]
    .sort((a, b) => (a.field.order ?? 0) - (b.field.order ?? 0))
    .map(({ field, value }) => ({ name: field.name, value: fieldText(value) }))
)

function fieldText(value: unknown): string {
  if (value === true || value === 'true') return 'Ja'
  if (value === false || value === 'false') return 'Nein'
  // Der Texteditor liefert HTML, hier steht nur der Text
  const text = new DOMParser().parseFromString(String(value ?? ''), 'text/html').body.textContent?.trim()
  return text || '-'
}

const bereich = ref<Bereich>()

const { mutate: setStatus, isPending } = useMutation({
  mutationFn: async (status: AnmeldungStatus) => {
    const input = { anmeldungId: anmeldung.value!.id }
    if (status === 'BESTAETIGT') await apiClient.anmeldung.verwaltungAnnehmen.mutate(input)
    if (status === 'ABGELEHNT') await apiClient.anmeldung.verwaltungAblehnen.mutate(input)
    if (status === 'STORNIERT') await apiClient.anmeldung.verwaltungStorno.mutate(input)
    return status
  },
  onSuccess: (status) => toast.success(`${name.value}: ${AnmeldungStatusMapping[status].human}`),
  onError: () => toast.error('Der Status konnte nicht geändert werden.'),
  onSettled: refresh,
})

const { mutate: erinnern, isPending: erinnertGerade } = useMutation({
  mutationFn: () => apiClient.anmeldung.fotoErinnerung.mutate({ anmeldungId: anmeldung.value!.id }),
  onSuccess: ({ verschickt }) =>
    verschickt > 0
      ? toast.success(`Erinnerung an ${anmeldung.value?.person.email} verschickt`)
      : toast.info('In den letzten 24 Stunden wurde schon erinnert.'),
  onError: () => toast.error('Die Erinnerung konnte nicht verschickt werden.'),
  onSettled: refresh,
})

const ablehnenOffen = ref(false)
const stornoOffen = ref(false)

const aktionen = computed(() => {
  const status = anmeldung.value?.status
  return [
    ...(status !== 'BESTAETIGT' ? [{ name: 'Bestätigen', onSelect: () => setStatus('BESTAETIGT') }] : []),
    ...(status !== 'ABGELEHNT' ? [{ name: 'Ablehnen', danger: true, onSelect: () => (ablehnenOffen.value = true) }] : []),
    ...(status !== 'STORNIERT' ? [{ name: 'Stornieren', danger: true, onSelect: () => (stornoOffen.value = true) }] : []),
  ]
})

const fotoModal = ref<InstanceType<typeof AvatarEditModal>>()
</script>

<template>
  <Alert
    v-if="error"
    type="danger"
    title="Diese Anmeldung gibt es nicht"
  >
    Sie wurde gelöscht oder du hast keinen Zugriff darauf.
  </Alert>

  <template v-else-if="anmeldung && veranstaltung">
    <PageHeader
      :title="name"
      :description="`Angemeldet am ${dayjs(anmeldung.createdAt).format('D. MMMM YYYY [um] HH:mm')} Uhr über ${anmeldung.unterveranstaltung.gliederung.name}`"
    >
      <template #badge>
        <Badge
          :color="statusColors[anmeldung.status]"
          :text="AnmeldungStatusMapping[anmeldung.status].human"
        />
        <Badge
          v-if="!anmeldung.person.photoId"
          color="danger"
          text="Foto fehlt"
        />
      </template>
      <Button
        color="secondary"
        class="flex items-center"
        @click="bereich = 'alles'"
      >
        <PencilSquareIcon class="size-5" />
        <span>Bearbeiten</span>
      </Button>
      <ActionMenu
        v-if="anmeldung.verwaltet"
        :items="aktionen"
      >
        <Button
          color="secondary"
          class="flex items-center"
        >
          <span>Weitere Aktionen</span>
          <ChevronDownIcon class="size-4" />
        </Button>
      </ActionMenu>
      <component
        :is="id ? 'RouterLink' : 'span'"
        v-for="{ id, label, icon } in [
          { id: anmeldung.vorigeId, label: 'Vorige Anmeldung', icon: ChevronLeftIcon },
          { id: anmeldung.naechsteId, label: 'Nächste Anmeldung', icon: ChevronRightIcon },
        ]"
        :key="label"
        :to="id ? anmeldungRoute(scope, id) : undefined"
        :aria-label="label"
        :title="label"
        :aria-disabled="!id"
        class="rounded-lg border border-gray-200 p-2 dark:border-gray-700"
        :class="id ? 'hover:bg-gray-50 dark:hover:bg-gray-800' : 'text-gray-400 dark:text-gray-600'"
        role="link"
      >
        <component
          :is="icon"
          class="size-5"
        />
      </component>
    </PageHeader>

    <div class="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_320px] items-start">
      <div class="flex min-w-0 flex-col gap-5">
        <Card title="Anmeldung">
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p class="mb-0 text-gray-500 dark:text-gray-400">{{ anmeldung.unterveranstaltung.gliederung.name }}</p>
              <p class="mb-0 text-lg font-semibold">{{ veranstaltung.name }}</p>
              <p class="mb-0 text-gray-500 dark:text-gray-400">
                {{ formatZeitraum(veranstaltung.beginn, veranstaltung.ende)
                }}<template v-if="veranstaltung.ort">, {{ veranstaltung.ort.name }}</template>
              </p>
            </div>
            <p class="mb-0 sm:text-right">
              <span class="block text-lg font-semibold">{{
                formatCurrency(anmeldung.unterveranstaltung.teilnahmegebuehr)
              }}</span>
              <span class="text-sm text-gray-500 dark:text-gray-400">Teilnahmebeitrag</span>
            </p>
          </div>
          <div
            v-if="anmeldung.verwaltet && anmeldung.status === 'OFFEN'"
            class="-mx-5 -mb-5 mt-5 flex flex-wrap items-center justify-between gap-3 rounded-b-xl border-t border-gray-200 bg-slate-50 px-5 py-4 dark:border-gray-700 dark:bg-slate-900"
          >
            <span class="text-gray-600 dark:text-gray-400">
              Die Familie bekommt eine E-Mail, sobald du entschieden hast.
            </span>
            <div class="flex flex-wrap gap-2">
              <Button
                color="outline"
                :disabled="isPending"
                @click="ablehnenOffen = true"
                >Ablehnen</Button
              >
              <Button
                class="flex items-center"
                :disabled="isPending"
                @click="setStatus('BESTAETIGT')"
              >
                <CheckIcon class="size-5" />
                <span>Anmeldung bestätigen</span>
              </Button>
            </div>
          </div>
        </Card>

        <Card
          title="Anwesenheit und Verpflegung"
          :description="verpflegung"
          edit-label="Anwesenheit und Verpflegung bearbeiten"
          @edit="bereich = 'verpflegung'"
        >
          <MahlzeitenTabelle
            :veranstaltung="veranstaltung"
            :mahlzeiten-ids="anmeldung.mahlzeiten.map(({ id }) => id)"
            :uebernachtungs-tage="anmeldung.uebernachtungsTage"
          />
        </Card>

        <Card
          title="Zusätzliche Angaben"
          description="Eigene Felder aus der Ausschreibung"
          edit-label="Zusätzliche Angaben bearbeiten"
          @edit="bereich = 'felder'"
        >
          <dl
            v-if="felder.length > 0"
            class="mb-0"
          >
            <div
              v-for="feld in felder"
              :key="feld.name"
              class="grid grid-cols-2 gap-3 rounded-lg px-3 py-2.5 odd:bg-gray-50 dark:odd:bg-gray-900"
            >
              <dt class="font-medium">{{ feld.name }}</dt>
              <dd class="mb-0 break-words">{{ feld.value }}</dd>
            </div>
          </dl>
          <p
            v-else
            class="mb-0 text-gray-500 dark:text-gray-400"
          >
            Keine zusätzlichen Angaben.
          </p>
        </Card>

        <AnmeldungVerlauf
          v-if="anmeldung.verwaltet"
          :anmeldung-id="anmeldung.id"
        />
      </div>

      <div class="flex min-w-0 flex-col gap-5">
        <Card
          title="Bemerkung"
          :edit-label="anmeldung.verwaltet ? 'Bemerkung bearbeiten' : undefined"
          @edit="bereich = 'bemerkung'"
        >
          <p
            class="mb-0 whitespace-pre-line break-words"
            :class="{ 'text-gray-500 dark:text-gray-400': !anmeldung.comment }"
          >
            {{ anmeldung.comment || 'Keine Bemerkung' }}
          </p>
        </Card>

        <Card title="Beitrag und Abrechnung">
          <dl class="mb-0">
            <div class="flex justify-between gap-3 rounded-lg bg-gray-50 px-3 py-2.5 dark:bg-gray-900">
              <dt class="font-medium">Teilnahmebeitrag</dt>
              <dd class="mb-0">{{ formatCurrency(anmeldung.unterveranstaltung.teilnahmegebuehr) }}</dd>
            </div>
          </dl>
          <Button
            v-if="anmeldung.verwaltet && anmeldung.status !== 'STORNIERT'"
            color="outline"
            class="mt-4"
            full
            @click="stornoOffen = true"
            >Abmelden und stornieren</Button
          >
        </Card>

        <Card title="Foto">
          <template #aside>
            <Badge
              v-if="!anmeldung.person.photoId"
              color="danger"
              text="Fehlt"
            />
          </template>
          <div class="flex items-center gap-4">
            <UserLogo
              :key="anmeldung.person.photoId ?? anmeldung.person.id"
              :firstname="anmeldung.person.firstname"
              :lastname="anmeldung.person.lastname"
              :photo-id="anmeldung.person.photoId"
              css-classes="size-20 shrink-0"
            />
            <div class="min-w-0">
              <p
                v-if="!anmeldung.person.photoId"
                class="mb-2"
              >
                Noch kein Foto hochgeladen.
              </p>
              <button
                type="button"
                class="font-medium text-primary-700 underline dark:text-primary-400"
                @click="fotoModal?.open()"
              >
                {{ anmeldung.person.photoId ? 'Foto ändern' : 'Foto hochladen' }}
              </button>
            </div>
          </div>
          <Button
            v-if="anmeldung.verwaltet && !anmeldung.person.photoId"
            color="outline"
            class="mt-4 flex items-center"
            full
            :disabled="erinnertGerade"
            @click="erinnern()"
          >
            <PaperAirplaneIcon class="size-5" />
            <span>Erinnerung senden</span>
          </Button>
        </Card>

        <Card
          title="Person"
          edit-label="Person bearbeiten"
          @edit="bereich = 'person'"
        >
          <ul class="flex flex-col gap-2.5">
            <li class="flex gap-3">
              <UserIcon class="size-5 shrink-0" />
              {{ name }}, {{ formatAge(anmeldung.person.birthday) }}
            </li>
            <li
              v-if="anmeldung.person.birthday"
              class="flex gap-3"
            >
              <CalendarDaysIcon class="size-5 shrink-0" />
              geboren am {{ dayjs(anmeldung.person.birthday).format('D. MMMM YYYY') }}
            </li>
            <li
              v-if="anmeldung.person.address"
              class="flex gap-3"
            >
              <MapPinIcon class="size-5 shrink-0" />
              <span>
                {{ anmeldung.person.address.street }} {{ anmeldung.person.address.streetNumber }}<br />
                {{ anmeldung.person.address.zip }} {{ anmeldung.person.address.city }}
              </span>
            </li>
          </ul>
        </Card>

        <Card
          title="Kontakt"
          edit-label="Kontakt bearbeiten"
          @edit="bereich = 'kontakt'"
        >
          <ul class="flex flex-col gap-2.5">
            <li class="flex gap-3">
              <EnvelopeIcon class="size-5 shrink-0" />
              <a
                :href="`mailto:${anmeldung.person.email}`"
                class="min-w-0 break-all text-primary-700 underline dark:text-primary-400"
                >{{ anmeldung.person.email }}</a
              >
            </li>
            <li
              v-if="anmeldung.person.telefon"
              class="flex gap-3"
            >
              <PhoneIcon class="size-5 shrink-0" />
              <a :href="`tel:${anmeldung.person.telefon}`">{{ anmeldung.person.telefon }}</a>
            </li>
          </ul>
        </Card>

        <Card
          title="Notfallkontakte"
          edit-label="Notfallkontakte bearbeiten"
          @edit="bereich = 'notfall'"
        >
          <ul class="flex flex-col gap-3">
            <li
              v-for="kontakt in anmeldung.person.notfallkontakte"
              :key="kontakt.id"
              class="flex items-start justify-between gap-3"
            >
              <span>
                <span class="block font-medium">{{ kontakt.firstname }} {{ kontakt.lastname }}</span>
                <a
                  :href="`tel:${kontakt.telefon}`"
                  class="text-gray-500 dark:text-gray-400"
                  >{{ kontakt.telefon }}</a
                >
              </span>
              <Badge
                v-if="kontakt.istErziehungsberechtigt"
                text="sorgeberechtigt"
              />
            </li>
          </ul>
          <p
            v-if="anmeldung.person.notfallkontakte.length === 0"
            class="mb-0 text-gray-500 dark:text-gray-400"
          >
            Niemand hinterlegt.
          </p>
        </Card>
      </div>
    </div>

    <AnmeldungBearbeiten
      v-if="bereich"
      :key="anmeldung.id + bereich"
      :anmeldung="anmeldung"
      :bereich="bereich"
      @close="bereich = undefined"
      @saved="refresh"
    />
    <AvatarEditModal
      ref="fotoModal"
      :person-id="anmeldung.person.id"
      :show-remove="!!anmeldung.person.photoId"
      @uploaded="refresh"
      @deleted="refresh"
    />
    <ConfirmDialog
      v-model:open="ablehnenOffen"
      title="Anmeldung ablehnen?"
      :description="`${name} wird abgelehnt und bekommt darüber eine E-Mail.`"
      action="Ablehnen"
      @confirm="setStatus('ABGELEHNT')"
    />
    <ConfirmDialog
      v-model:open="stornoOffen"
      title="Anmeldung stornieren?"
      :description="`${name} wird abgemeldet und bekommt darüber eine E-Mail. Der Platz wird frei.`"
      action="Stornieren"
      @confirm="setStatus('STORNIERT')"
    />
  </template>
</template>
