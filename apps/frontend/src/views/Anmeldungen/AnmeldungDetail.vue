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
import steg from '@/assets/images/steg.webp'
import GroesseDialog from '@/components/tshirt/GroesseDialog.vue'
import { tshirtAenderbar, tshirtText } from '@/components/tshirt/groesse'
import ActionMenu from '@/components/UIComponents/ActionMenu.vue'
import AvatarEditModal from '@/components/UIComponents/AvatarEditModal.vue'
import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import PersonFoto from '@/components/UIComponents/PersonFoto.vue'
import VerdeckteAngaben from '@/components/UIComponents/VerdeckteAngaben.vue'
import { anmeldungRoute, useAnmeldung } from '@/composables/useAnmeldung'
import { useNachrichtSenden } from '@/composables/useNachrichtSenden'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { formatAge } from '@/helpers/formatAge'
import type { StatusColors } from '@/helpers/getAnmeldungStatusColors'
import { htmlToText } from '@/helpers/htmlToText'
import { formatZeitraum } from '@/helpers/formatZeitraum'
import {
  AnmeldungStatusMapping,
  antwortText,
  EssgewohnheitMapping,
  NahrungsmittelIntoleranzMapping,
  type AnmeldungStatus,
} from '@codeanker/api'
import { dayjs, formatCent, formatDate } from '@codeanker/helpers'
import AblehnenDialog from './AblehnenDialog.vue'
import AbmeldenDialog from './AbmeldenDialog.vue'
import AnmeldungBearbeiten, { type Bereich } from './AnmeldungBearbeiten.vue'
import AufenthaltKarte from './AufenthaltKarte.vue'
import AnmeldungVerlauf from './AnmeldungVerlauf.vue'
import MahlzeitenTabelle from './MahlzeitenTabelle.vue'

const { setTitle } = useRouteTitle()
setTitle('Anmeldung')

const { scope, anmeldung, refresh } = useAnmeldung()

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
  if (!anmeldung.value.sichtbar.gesundheit) return `${gewohnheit}, Unverträglichkeiten mit deiner Rolle nicht sichtbar`
  return ohne.length > 0 ? `${gewohnheit}, verträgt nicht: ${ohne.join(', ')}` : gewohnheit
})

const felder = computed(() =>
  [...(anmeldung.value?.customFieldValues ?? [])]
    .sort((a, b) => (a.field.order ?? 0) - (b.field.order ?? 0))
    // Der Texteditor liefert HTML, hier steht nur der Text
    .map(({ field, value }) => ({ name: field.name, value: htmlToText(antwortText(field.type, value)) || '-' }))
)
const angaben = computed(() => [
  ...(anmeldung.value && (anmeldung.value.tshirtAngebot || anmeldung.value.tshirtBestellt)
    ? [{ name: 'T-Shirt-Größe', value: tshirtText(anmeldung.value) }]
    : []),
  ...felder.value,
])
const tshirtOffen = ref(false)
const tshirtPreis = computed(() => {
  if (!anmeldung.value?.tshirtBestellt) return undefined
  const preis = anmeldung.value.tshirtAngebot?.preis ?? 0
  return preis > 0 ? formatCent(preis) : 'kostenlos'
})

const bereich = ref<Bereich>()

const { mutate: setStatus, isPending } = useMutation({
  mutationFn: async ({ status, begruendung }: { status: AnmeldungStatus; begruendung?: string }) => {
    const input = { anmeldungId: anmeldung.value!.id }
    if (status === 'BESTAETIGT') await apiClient.anmeldung.verwaltungAnnehmen.mutate(input)
    if (status === 'ABGELEHNT') await apiClient.anmeldung.verwaltungAblehnen.mutate({ ...input, begruendung })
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

/** Vor der Bestätigung fällt nichts an, dann genügt eine Rückfrage */
const mitStorno = computed(() => anmeldung.value?.status === 'BESTAETIGT' || !!anmeldung.value?.abrechnung?.angaben.abgemeldetAm)
const beitragszeilen = computed(() => {
  if (!anmeldung.value) return []
  const { abrechnung, unterveranstaltung } = anmeldung.value
  const abgemeldetAm = abrechnung?.angaben.abgemeldetAm
  const beitrag = abrechnung?.angaben.beitragAbweichend ?? unterveranstaltung.teilnahmegebuehr
  return [
    { name: 'Teilnahmebeitrag', wert: abgemeldetAm ? 'entfällt' : formatCent(beitrag) },
    ...(abrechnung && abgemeldetAm
      ? [
          { name: 'Abgemeldet', wert: [formatDate(abgemeldetAm), abrechnung.abmeldegrund].filter(Boolean).join(', ') },
          { name: 'Storno', wert: formatCent(abrechnung.anspruch.storno) },
        ]
      : []),
    ...(tshirtPreis.value ? [{ name: 'T-Shirt', wert: abgemeldetAm && !abrechnung?.anspruch.tshirt ? 'entfällt' : tshirtPreis.value }] : []),
    ...(abrechnung?.anspruch.abweichend && abrechnung.begruendung ? [{ name: 'Begründung', wert: abrechnung.begruendung }] : []),
    ...(abrechnung && (anmeldung.value.status === 'BESTAETIGT' || abgemeldetAm || abrechnung.lauf)
      ? [{ name: 'Abrechnung', wert: abrechnung.lauf ? `${abrechnung.lauf.nummer}. Lauf${abrechnung.offen === 0 ? '' : ', Änderung offen'}` : 'Noch in keinem Lauf' }]
      : []),
  ]
})

const { darfSchreiben, nachrichtSenden } = useNachrichtSenden()
const ablehnenOffen = ref(false)
const stornoOffen = ref(false)

const darf = computed(() => anmeldung.value?.darf ?? { bearbeiten: false, entscheiden: false, abmelden: false })
const aktionen = computed(() => {
  const status = anmeldung.value?.status
  const { entscheiden, abmelden } = darf.value
  return [
    ...(anmeldung.value && darfSchreiben.value ? [{ name: 'Nachricht senden', onSelect: () => nachrichtSenden([anmeldung.value!.id]) }] : []),
    ...(entscheiden && status !== 'BESTAETIGT' ? [{ name: 'Bestätigen', onSelect: () => setStatus({ status: 'BESTAETIGT' }) }] : []),
    ...(entscheiden && status === 'OFFEN' ? [{ name: 'Ablehnen', danger: true, onSelect: () => (ablehnenOffen.value = true) }] : []),
    ...(abmelden && status !== 'STORNIERT' ? [{ name: 'Stornieren', danger: true, onSelect: () => (stornoOffen.value = true) }] : []),
  ]
})

const mitFoto = computed(() => anmeldung.value?.unterveranstaltung.veranstaltung.fotoAbfragen)
const fotoModal = ref<InstanceType<typeof AvatarEditModal>>()
</script>

<template>
  <template v-if="anmeldung && veranstaltung">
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
          v-if="mitFoto && !anmeldung.person.photoId"
          color="danger"
          text="Foto fehlt"
        />
      </template>
      <Button
        v-if="darf.bearbeiten"
        color="secondary"
        class="flex items-center"
        @click="bereich = 'alles'"
      >
        <PencilSquareIcon class="size-5" />
        <span>Bearbeiten</span>
      </Button>
      <ActionMenu
        v-if="anmeldung.verwaltet && aktionen.length > 0"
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

    <!-- Unterhalb von xl liegen alle Karten in einem Raster, auf dem Tablet zweispaltig -->
    <div class="grid grid-cols-1 items-start gap-5 md:grid-cols-2 xl:grid-cols-detail">
      <div class="flex min-w-0 flex-col gap-5 max-xl:contents">
        <Card title="Anmeldung" class="max-xl:order-[1] md:max-xl:col-span-2">
          <div class="flex flex-wrap items-center gap-4">
            <img
              :src="anmeldung.bildUrl ?? steg"
              alt=""
              class="size-[84px] shrink-0 rounded-[10px] object-cover"
            />
            <div class="min-w-0 grow basis-44">
              <p class="mb-0 text-gray-600 dark:text-gray-400">{{ anmeldung.unterveranstaltung.gliederung.name }}</p>
              <p class="mb-0 text-lg font-semibold">{{ veranstaltung.name }}</p>
              <p class="mb-0 text-gray-600 dark:text-gray-400">
                {{ formatZeitraum(veranstaltung.beginn, veranstaltung.ende)
                }}<template v-if="veranstaltung.ort">, {{ veranstaltung.ort.name }}</template>
              </p>
            </div>
            <p class="mb-0 sm:text-right">
              <span class="block text-lg font-semibold">{{
                formatCent(anmeldung.unterveranstaltung.teilnahmegebuehr)
              }}</span>
              <span class="text-sm text-gray-600 dark:text-gray-400">Teilnahmebeitrag</span>
            </p>
          </div>
          <div
            v-if="anmeldung.verwaltet && darf.entscheiden && anmeldung.status === 'OFFEN'"
            class="-mx-5 -mb-5 mt-5 flex flex-wrap items-center justify-between gap-3 rounded-b-xl border-t border-gray-200 bg-gray-50 px-5 py-4 dark:border-gray-700 dark:bg-gray-900 sm:flex-nowrap"
          >
            <span class="min-w-0 text-gray-600 dark:text-gray-400">
              Die Familie bekommt eine E-Mail, sobald du entschieden hast.
            </span>
            <div class="flex gap-2 max-sm:flex-wrap sm:shrink-0">
              <Button
                color="outline"
                :disabled="isPending"
                @click="ablehnenOffen = true"
                >Ablehnen</Button
              >
              <Button
                class="flex items-center"
                :disabled="isPending"
                @click="setStatus({ status: 'BESTAETIGT' })"
              >
                <CheckIcon class="size-5" />
                <span>Anmeldung bestätigen</span>
              </Button>
            </div>
          </div>
        </Card>

        <Card
          title="Anwesenheit und Verpflegung"
          class="max-xl:order-[6] md:max-xl:col-span-2"
          :description="verpflegung"
          :edit-label="darf.bearbeiten ? 'Anwesenheit und Verpflegung bearbeiten' : undefined"
          @edit="bereich = 'verpflegung'"
        >
          <MahlzeitenTabelle
            :veranstaltung="veranstaltung"
            :mahlzeiten-ids="anmeldung.mahlzeiten.map(({ id }) => id)"
            :uebernachtungs-tage="anmeldung.uebernachtungsTage"
          />
        </Card>

        <AufenthaltKarte
          v-if="anmeldung.unterkunft || anmeldung.essen"
          class="max-xl:order-[6] md:max-xl:col-span-2"
          :anmeldung="anmeldung"
          @gespeichert="refresh()"
        />

        <Card
          title="Zusätzliche Angaben"
          class="max-xl:order-[7] md:max-xl:col-span-2"
          description="Eigene Felder aus der Ausschreibung"
          :edit-label="darf.bearbeiten ? 'Zusätzliche Angaben bearbeiten' : undefined"
          @edit="bereich = 'felder'"
        >
          <dl
            v-if="angaben.length > 0"
            class="mb-0"
          >
            <div
              v-for="feld in angaben"
              :key="feld.name"
              class="grid grid-cols-2 gap-3 rounded-lg px-3 py-2.5 odd:bg-gray-50 dark:odd:bg-gray-900"
            >
              <dt class="font-medium">{{ feld.name }}</dt>
              <dd class="mb-0 break-words">{{ feld.value }}</dd>
            </div>
          </dl>
          <p
            v-else
            class="mb-0 text-gray-600 dark:text-gray-400"
          >
            Keine zusätzlichen Angaben.
          </p>
        </Card>

        <AnmeldungVerlauf
          v-if="anmeldung.verwaltet"
          class="max-xl:order-[10] md:max-xl:col-span-2"
          :anmeldung-id="anmeldung.id"
        />
      </div>

      <div class="flex min-w-0 flex-col gap-5 max-xl:contents">
        <Card
          title="Bemerkung"
          class="max-xl:order-[2]"
          :edit-label="anmeldung.verwaltet && darf.bearbeiten ? 'Bemerkung bearbeiten' : undefined"
          @edit="bereich = 'bemerkung'"
        >
          <p
            class="mb-0 whitespace-pre-line break-words"
            :class="{ 'text-gray-600 dark:text-gray-400': !anmeldung.comment }"
          >
            {{ anmeldung.comment || 'Keine Bemerkung' }}
          </p>
        </Card>

        <Card
          title="Beitrag und Abrechnung"
          class="max-xl:order-[8]"
          :edit-label="darf.bearbeiten && tshirtAenderbar(anmeldung) ? 'T-Shirt ändern' : undefined"
          @edit="tshirtOffen = true"
        >
          <dl class="mb-0">
            <div
              v-for="zeile in beitragszeilen"
              :key="zeile.name"
              class="flex justify-between gap-3 rounded-lg px-3 py-2.5 odd:bg-gray-50 dark:odd:bg-gray-900"
            >
              <dt class="font-medium">{{ zeile.name }}</dt>
              <dd class="mb-0 min-w-0 break-words text-right">{{ zeile.wert }}</dd>
            </div>
          </dl>
          <Button
            v-if="anmeldung.verwaltet && darf.abmelden && anmeldung.status !== 'STORNIERT'"
            color="outline"
            class="mt-4"
            full
            @click="stornoOffen = true"
            >Abmelden und stornieren</Button
          >
          <Button
            v-else-if="anmeldung.verwaltet && anmeldung.darf.stornoAendern && mitStorno"
            color="outline"
            class="mt-4"
            full
            @click="stornoOffen = true"
            >Storno ändern</Button
          >
        </Card>

        <Card
          v-if="mitFoto"
          title="Foto"
          class="max-xl:order-[4]"
        >
          <template #aside>
            <Badge
              v-if="!anmeldung.person.photoId"
              color="danger"
              text="Fehlt"
            />
          </template>
          <div class="flex items-center gap-4">
            <PersonFoto
              :person-id="anmeldung.person.id"
              :photo-id="anmeldung.person.photoId"
              :name="name"
            />
            <div class="min-w-0">
              <p
                v-if="!anmeldung.person.photoId"
                class="mb-2"
              >
                Noch kein Foto hochgeladen.
              </p>
              <button
                v-if="darf.bearbeiten"
                type="button"
                class="font-medium text-primary-700 underline dark:text-primary-400"
                @click="fotoModal?.open()"
              >
                {{ anmeldung.person.photoId ? 'Foto ändern' : 'Foto hochladen' }}
              </button>
            </div>
          </div>
          <Button
            v-if="anmeldung.verwaltet && darf.bearbeiten && !anmeldung.person.photoId"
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
          class="max-xl:order-[3]"
          :edit-label="darf.bearbeiten ? 'Person bearbeiten' : undefined"
          @edit="bereich = 'person'"
        >
          <ul class="grid gap-x-4 gap-y-2.5 xl:grid-cols-[repeat(auto-fit,minmax(165px,1fr))]">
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
          class="max-xl:order-[5]"
          :edit-label="darf.bearbeiten ? 'Kontakt bearbeiten' : undefined"
          @edit="bereich = 'kontakt'"
        >
          <VerdeckteAngaben v-if="!anmeldung.sichtbar.kontakt" />
          <ul
            v-else
            class="grid gap-x-4 gap-y-2.5 xl:grid-cols-[repeat(auto-fit,minmax(220px,1fr))]"
          >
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
          class="max-xl:order-[9]"
          :edit-label="darf.bearbeiten ? 'Notfallkontakte bearbeiten' : undefined"
          @edit="bereich = 'notfall'"
        >
          <VerdeckteAngaben v-if="!anmeldung.sichtbar.gesundheit" />
          <ul
            v-else
            class="grid gap-x-4 gap-y-3 xl:grid-cols-[repeat(auto-fit,minmax(165px,1fr))]"
          >
            <li
              v-for="kontakt in anmeldung.person.notfallkontakte"
              :key="kontakt.id"
              class="flex flex-wrap items-start justify-between gap-x-3 gap-y-1"
            >
              <span>
                <span class="block font-medium">{{ kontakt.firstname }} {{ kontakt.lastname }}</span>
                <a
                  :href="`tel:${kontakt.telefon}`"
                  class="text-gray-600 dark:text-gray-400"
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
            v-if="anmeldung.sichtbar.gesundheit && anmeldung.person.notfallkontakte.length === 0"
            class="mb-0 text-gray-600 dark:text-gray-400"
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
    <GroesseDialog
      v-if="tshirtOffen"
      :anmeldung="anmeldung"
      @close="tshirtOffen = false"
      @gespeichert="refresh()"
    />
    <AvatarEditModal
      ref="fotoModal"
      :person-id="anmeldung.person.id"
      :show-remove="!!anmeldung.person.photoId"
      @uploaded="refresh"
      @deleted="refresh"
    />
    <AblehnenDialog
      v-if="ablehnenOffen"
      title="Anmeldung ablehnen?"
      :description="`${name} wird abgelehnt und bekommt darüber eine E-Mail.`"
      @ablehnen="(begruendung) => { ablehnenOffen = false; setStatus({ status: 'ABGELEHNT', begruendung }) }"
      @close="ablehnenOffen = false"
    />
    <AbmeldenDialog
      v-if="stornoOffen && mitStorno && anmeldung.abrechnung"
      :anmeldung="anmeldung"
      @close="stornoOffen = false"
      @gespeichert="refresh()"
    />
    <ConfirmDialog
      v-else
      v-model:open="stornoOffen"
      title="Anmeldung stornieren?"
      :description="`${name} wird abgemeldet und bekommt darüber eine E-Mail. Der Platz wird frei.`"
      action="Stornieren"
      @confirm="setStatus({ status: 'STORNIERT' })"
    />
  </template>
</template>
