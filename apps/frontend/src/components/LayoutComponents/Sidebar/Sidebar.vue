<script setup lang="ts">
import {
  ArchiveBoxIcon,
  BanknotesIcon,
  ArrowDownTrayIcon,
  ArrowRightOnRectangleIcon,
  Bars3Icon,
  CakeIcon,
  CalendarDaysIcon,
  ClipboardDocumentCheckIcon,
  Cog6ToothIcon,
  CubeIcon,
  DocumentCurrencyEuroIcon,
  EnvelopeIcon,
  KeyIcon,
  GlobeEuropeAfricaIcon,
  HandThumbUpIcon,
  HomeIcon,
  HomeModernIcon,
  IdentificationIcon,
  MapPinIcon,
  MegaphoneIcon,
  QueueListIcon,
  ShoppingBagIcon,
  TicketIcon,
  UsersIcon,
  LockOpenIcon,
} from '@heroicons/vue/24/outline'
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import type { StatusColors } from '@/helpers/getAccountStatusColors'
import { teilnehmendeNavigation } from '../teilnehmendeNavigation'
import SidebarSymbole from './SidebarSymbole.vue'
import SidebarItems, { type DividerItem, type SidebarChild, type SidebarItem } from './SidebarItems.vue'

import DarkModeSwitch from '@/components/DarkModeSwitch.vue'
import UserLogo from '@/components/UIComponents/UserLogo.vue'
import { useAktiveVeranstaltung } from '@/composables/useAktiveVeranstaltung'
import { useAnmeldungenCount } from '@/composables/useAnmeldungenCount'
import { eigeneGliederung, loggedInAccount, logout } from '@/composables/useAuthentication'
import { useTickets } from '@/composables/useTickets'
import { useAssets } from '@/composables/useAssets'
import Badge from '@/components/UIComponents/Badge.vue'
import {
  darfInGliederung,
  darfIrgendwo,
  darfPlattform,
  istSystemAdmin,
  istTeilnehmend,
  verwaltetVeranstaltung,
  type RechtOderIrgendeins,
} from '@/composables/useRechte'

defineProps<{
  /** Nur Symbole, für die Breite eines Tablets */
  schmal?: boolean
}>()

const emit = defineEmits<{ umschalten: [] }>()

const { logoSmall } = useAssets()

const teilnehmend = computed(istTeilnehmend)

/** Unter dem Namen steht die Rolle, bei mehreren die zuerst vergebene */
const rolle = computed<{ name: string; farbe: StatusColors }>(() => {
  if (istSystemAdmin()) return { name: 'System Admin', farbe: 'danger' }
  if (teilnehmend.value) return { name: 'Benutzer', farbe: 'muted' }
  return { name: loggedInAccount.value?.rollenname ?? 'Gliederung Admin', farbe: 'warning' }
})

const { tickets } = useTickets()
/** Belege gibt ab, wer zur Crew gehört oder eine Rolle in einer Veranstaltung hat */
const legtAus = computed(
  () =>
    verwaltetVeranstaltung(undefined) ||
    tickets.value.some(({ ausschreibung, status }) => ausschreibung.type === 'CREW' && status === 'BESTAETIGT')
)

const { veranstaltungId, veranstaltung, verwaltend, darfHier } = useAktiveVeranstaltung()
const { data: anmeldungen } = useAnmeldungenCount(() =>
  darfHier('anmeldungen.ansehen') && veranstaltungId.value
    ? { type: 'veranstaltung', veranstaltungId: veranstaltungId.value }
    : undefined
)
const route = useRoute()

type Bereich = SidebarChild & { recht: RechtOderIrgendeins }

const nurErlaubte = (bereiche: Bereich[]): SidebarChild[] => bereiche.filter(({ recht }) => darfHier(recht))

/** Bereiche der eigenen Ausschreibung einer Gliederung */
function gliederungNavigation(unterveranstaltungId: string): Bereich[] {
  const params = { unterveranstaltungId }
  return [
    { name: 'Übersicht', recht: '*', icon: HomeIcon, route: { name: 'UnterveranstaltungDetail', params } },
    {
      name: 'Anmeldungen',
      recht: 'anmeldungen.ansehen',
      icon: UsersIcon,
      inLeiste: true,
      route: { name: 'Ausschreibung Anmeldungen', params },
      activeFor: ['Ausschreibung Anmeldung'],
      ...offeneAnmeldungen.value,
    },
    {
      name: 'Marketingseite',
      recht: 'ausschreibungen.bearbeiten',
      icon: MegaphoneIcon,
      route: { name: 'Marketingseite bearbeiten', params: { ...params, abschnitt: 'kopfbereich' } },
      activeFor: ['Ausschreibung Marketingseite'],
    },
    { name: 'Programm', recht: 'programm.ansehen', icon: CalendarDaysIcon, route: { name: 'Ausschreibung Programm', params } },
    { name: 'Verpflegung', recht: 'verpflegung.ansehen', icon: CakeIcon, route: { name: 'Ausschreibung Verpflegung', params } },
    {
      name: 'Anwesenheit',
      recht: 'anwesenheit.ansehen',
      icon: ClipboardDocumentCheckIcon,
      inLeiste: true,
      route: { name: 'Ausschreibung Anwesenheit', params },
    },
    {
      name: 'E-Mails',
      recht: 'emails.ansehen',
      icon: EnvelopeIcon,
      route: { name: 'Ausschreibung E-Mails', params },
      activeFor: ['Ausschreibung E-Mail schreiben', 'Ausschreibung E-Mail prüfen', 'Ausschreibung E-Mail Bericht'],
    },
    { name: 'Listen & Exporte', recht: 'exporte.ansehen', icon: ArrowDownTrayIcon, route: { name: 'Ausschreibung Exporte', params } },
    {
      name: 'Einstellungen',
      recht: 'ausschreibungen.bearbeiten',
      icon: Cog6ToothIcon,
      route: { name: 'UnterveranstaltungEdit', params },
      activeFor: ['Ausschreibung Dokumente', 'Ausschreibung Felder'],
    },
  ]
}

const offeneAnmeldungen = computed(() => {
  const offen = anmeldungen.value?.OFFEN ?? 0
  return { badge: offen > 0 ? offen.toString() : undefined, badgeTitle: `${offen} offen` }
})

/** Bereiche der geöffneten Veranstaltung */
const veranstaltungNavigation = computed<SidebarChild[]>(() => {
  const { unterveranstaltungId } = route.params
  if (!verwaltend.value) {
    return unterveranstaltungId ? nurErlaubte(gliederungNavigation(unterveranstaltungId as string)) : []
  }
  if (!veranstaltungId.value) return []

  const params = { veranstaltungId: veranstaltungId.value }

  return nurErlaubte([
    { name: 'Übersicht', recht: '*', icon: HomeIcon, route: { name: 'Verwaltung Veranstaltungsdetails', params } },
    {
      name: 'Anmeldungen',
      recht: 'anmeldungen.ansehen',
      icon: UsersIcon,
      inLeiste: true,
      route: { name: 'Verwaltung Veranstaltung Anmeldungen', params },
      activeFor: ['Verwaltung Veranstaltung Anmeldung'],
      ...offeneAnmeldungen.value,
    },
    {
      name: 'Crew',
      recht: 'crew.ansehen',
      icon: IdentificationIcon,
      route: { name: 'Verwaltung Veranstaltung Crew', params },
    },
    {
      name: 'Ausschreibungen',
      recht: 'ausschreibungen.ansehen',
      icon: MegaphoneIcon,
      route: { name: 'Verwaltung Veranstaltung Ausschreibungen', params },
      activeFor: ['Auschreibungen'],
    },
    { name: 'Programm', recht: 'programm.ansehen', icon: CalendarDaysIcon, route: { name: 'Verwaltung Veranstaltung Programm', params } },
    {
      name: 'Unterbringung',
      recht: 'unterbringung.ansehen',
      icon: HomeModernIcon,
      route: { name: 'Verwaltung Veranstaltung Unterbringung', params },
    },
    {
      name: 'Verpflegung',
      recht: 'verpflegung.ansehen',
      icon: CakeIcon,
      route: { name: 'Verwaltung Veranstaltung Verpflegung', params },
      activeFor: ['Verpflegung Mahlzeit'],
    },
    ...(veranstaltung.value?.tshirts?.aktiv
      ? [
          {
            name: 'T-Shirts',
            recht: 'tshirts.ansehen' as const,
            icon: ShoppingBagIcon,
            route: { name: 'Verwaltung Veranstaltung T-Shirts', params },
          },
        ]
      : []),
    {
      name: 'Anwesenheit',
      recht: 'anwesenheit.ansehen',
      icon: ClipboardDocumentCheckIcon,
      inLeiste: true,
      route: { name: 'Verwaltung Veranstaltung Anwesenheit', params },
    },
    {
      name: 'E-Mails',
      recht: 'emails.ansehen',
      icon: EnvelopeIcon,
      route: { name: 'E-Mails Gesendet', params },
      activeFor: ['Verwaltung Veranstaltung E-Mails'],
    },
    ...(darfHier('finanzen.ansehen') || darfHier('kiosk.ansehen')
      ? [
          {
            name: 'Finanzen',
            recht: '*' as const,
            icon: BanknotesIcon,
            // Wer nur den Kiosk führt, landet dort
            route: { name: darfHier('finanzen.ansehen') ? 'Finanzen Plan' : 'Finanzen Kiosk', params },
            activeFor: ['Verwaltung Veranstaltung Finanzen'],
          },
        ]
      : []),
    { name: 'Listen & Exporte', recht: 'exporte.ansehen', icon: ArrowDownTrayIcon, route: { name: 'Verwaltung Veranstaltung Exporte', params } },
    { name: 'Einstellungen', recht: 'einstellungen.ansehen', icon: Cog6ToothIcon, route: { name: 'Verwaltung Veranstaltung Einstellungen', params } },
  ])
})

/** Bereiche außerhalb der Veranstaltungen. Eine Gliederung verwaltet dort nur ihre Personen und Zugriffe. */
const stammdatenNavigation = computed<Array<SidebarItem | DividerItem>>(() => {
  const punkte: Array<SidebarItem & { visible: boolean }> = [
    {
      type: 'SidebarItem',
      name: 'Personen',
      route: { name: 'Verwaltung Personen' },
      icon: UsersIcon,
      visible: darfIrgendwo('personen.ansehen'),
    },
    {
      type: 'SidebarItem',
      name: 'Gliederungen',
      route: { name: 'Verwaltung Gliederungen' },
      icon: MapPinIcon,
      visible: darfIrgendwo('stammdaten.ansehen'),
    },
    {
      type: 'SidebarItem',
      name: 'Orte',
      route: { name: 'Verwaltung Orte' },
      icon: GlobeEuropeAfricaIcon,
      visible: darfIrgendwo('stammdaten.ansehen'),
    },
    {
      type: 'SidebarItem',
      name: 'Zelte',
      route: { name: 'Verwaltung Zelte' },
      icon: ArchiveBoxIcon,
      visible: darfIrgendwo('stammdaten.ansehen'),
    },
    {
      type: 'SidebarItem',
      name: 'Accounts',
      route: { name: 'Verwaltung Accounts' },
      icon: KeyIcon,
      visible: istSystemAdmin(),
    },
    {
      type: 'SidebarItem',
      name: 'Berechtigungen',
      route: { name: istSystemAdmin() ? 'Verwaltung Berechtigungen' : 'Gliederung Berechtigungen' },
      icon: LockOpenIcon,
      visible: istSystemAdmin() || darfInGliederung('einstellungen.bearbeiten'),
    },
    {
      type: 'SidebarItem',
      name: 'Aktivität',
      route: { name: 'Verwaltung Aktivitäten' },
      icon: QueueListIcon,
      visible: darfPlattform('aktivitaet.ansehen'),
    },
  ]
  const name = darfPlattform('*') ? 'Verwaltung' : (eigeneGliederung.value?.name ?? 'Verwaltung')
  return [{ type: 'DividerItem', name, visible: punkte.some(({ visible }) => visible) }, ...punkte]
})

const navigation = computed<Array<SidebarItem | DividerItem>>(() => [
  {
    type: 'SidebarItem',
    name: 'Veranstaltungen',
    route: { name: 'Dashboard' },
    icon: CalendarDaysIcon,
    visible: !teilnehmend.value,
    childrenTitle: veranstaltung.value?.name,
    children: veranstaltungNavigation.value,
  },

  ...teilnehmendeNavigation.map(
    ({ name, icon }): SidebarItem => ({
      type: 'SidebarItem',
      name,
      icon,
      route: { name },
      visible: teilnehmend.value,
    })
  ),

  ...stammdatenNavigation.value,

  // Wer die Verwaltung nutzt, kann trotzdem eigene Kinder angemeldet oder etwas ausgelegt haben
  { type: 'DividerItem', name: 'Für mich', visible: !teilnehmend.value && (tickets.value.length > 0 || legtAus.value) },
  {
    type: 'SidebarItem',
    name: 'Tickets',
    route: { name: 'Tickets' },
    icon: TicketIcon,
    visible: !teilnehmend.value && tickets.value.length > 0,
  },
  {
    type: 'SidebarItem',
    name: 'Meine Belege',
    route: { name: 'Meine Belege' },
    icon: DocumentCurrencyEuroIcon,
    visible: !teilnehmend.value && legtAus.value,
  },

  { type: 'DividerItem', name: 'Entwicklung', visible: !teilnehmend.value },
  {
    type: 'SidebarItem',
    name: 'Komponenten',
    route: { name: 'Komponenten' },
    icon: CubeIcon,
    visible: istSystemAdmin(),
  },
  {
    type: 'SidebarItem',
    name: 'Mitwirkende',
    route: { name: 'Mitwirkende' },
    icon: HandThumbUpIcon,
    visible: !teilnehmend.value,
  },
])
</script>

<template>
  <div
    v-if="schmal"
    class="flex h-full flex-col items-center px-2.5 py-[18px] font-medium text-primary-900 dark:text-gray-200"
  >
    <RouterLink
      :to="{ name: 'Dashboard' }"
      aria-label="brahmsee.digital, zur Startseite"
      class="relative h-[38px] w-[52px] shrink-0 overflow-hidden rounded-lg bg-primary-700"
    >
      <img
        :src="logoSmall"
        alt=""
        class="absolute inset-x-0 bottom-0 mx-auto h-7"
      />
    </RouterLink>
    <button
      type="button"
      class="mt-5 rounded-lg p-2 hover:bg-gray-100 dark:hover:bg-gray-700"
      aria-label="Menü ausklappen"
      title="Menü ausklappen"
      aria-expanded="false"
      @click="emit('umschalten')"
    >
      <Bars3Icon class="size-[22px]" />
    </button>
    <SidebarSymbole
      :navigation="navigation"
      class="mt-3 min-h-0 w-full grow overflow-y-auto border-t-2 border-primary-200 pt-3 dark:border-gray-600"
    />
    <div class="size-10 shrink-0 pt-2">
      <UserLogo
        :name="loggedInAccount?.person.firstname + ' ' + loggedInAccount?.person.lastname"
        :photo-id="loggedInAccount?.person.photoId"
      />
    </div>
  </div>
  <div
    v-else
    class="flex h-full flex-col p-5 font-medium text-primary-900 max-md:pt-[max(20px,env(safe-area-inset-top))] dark:text-gray-200"
  >
    <!-- Sidebar Header -->
    <div class="shrink-0 mb-3 px-4 py-[9px] relative text-white bg-primary-700 w-full rounded-lg text-right text-[15px]">
      <img
        :src="logoSmall"
        alt="Dilly"
        class="absolute left-3 bottom-0 h-7"
      />
      brahmsee.digital
    </div>

    <!-- Sidebar Item List -->
    <SidebarItems
      :navigation="navigation"
      class="grow overflow-y-auto"
    />

    <!-- User Management -->
    <div class="flex items-center space-x-3 pt-4 border-t border-gray-300 dark:border-gray-600">
      <div class="w-10 h-10">
        <UserLogo
          :name="loggedInAccount?.person.firstname + ' ' + loggedInAccount?.person.lastname"
          :photo-id="loggedInAccount?.person.photoId"
        />
      </div>
      <component
        :is="teilnehmend ? 'span' : 'router-link'"
        :to="teilnehmend ? undefined : { name: 'Mein Login' }"
        :title="teilnehmend ? undefined : 'Mein Login'"
        class="grow text-sm"
        >Moin, {{ loggedInAccount?.person.firstname }}</component
      >
      <button
        type="button"
        class="shrink-0 flex items-center justify-center h-8 aspect-square"
        aria-label="Abmelden"
        title="Abmelden"
        @click="() => logout()"
      >
        <ArrowRightOnRectangleIcon class="h-5 aspect-square" />
      </button>
    </div>

    <div class="mt-4 flex items-center justify-between md:justify-center">
      <Badge
        :text="rolle.name"
        :color="rolle.farbe"
        class="text-xs"
      />
      <DarkModeSwitch class="md:hidden" />
    </div>
  </div>
</template>
