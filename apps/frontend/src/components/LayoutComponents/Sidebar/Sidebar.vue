<script setup lang="ts">
import {
  ArrowDownTrayIcon,
  ArrowRightOnRectangleIcon,
  Bars3Icon,
  CalendarDaysIcon,
  ClipboardDocumentCheckIcon,
  Cog6ToothIcon,
  CubeIcon,
  KeyIcon,
  GlobeEuropeAfricaIcon,
  HandThumbUpIcon,
  HomeIcon,
  MapPinIcon,
  MegaphoneIcon,
  QueueListIcon,
  TicketIcon,
  UsersIcon,
  LockOpenIcon,
} from '@heroicons/vue/24/outline'
import { computed } from 'vue'
import { useRoute } from 'vue-router'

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
import { roleMapping } from '@codeanker/api'
import { roleColors } from '@/helpers/constants'

defineProps<{
  /** Nur Symbole, für die Breite eines Tablets */
  schmal?: boolean
}>()

const emit = defineEmits<{ umschalten: [] }>()

const { logoSmall } = useAssets()

const role = computed(() => loggedInAccount.value?.role ?? 'USER')

const hasPermissionToView = (permissions: string[]) => {
  return permissions.includes(role.value)
}

const { tickets } = useTickets()

const { veranstaltungId, veranstaltung } = useAktiveVeranstaltung()
const { data: anmeldungen } = useAnmeldungenCount(() =>
  role.value !== 'USER' && veranstaltungId.value
    ? { type: 'veranstaltung', veranstaltungId: veranstaltungId.value }
    : undefined
)
const route = useRoute()

/** Bereiche der eigenen Ausschreibung einer Gliederung */
function gliederungNavigation(unterveranstaltungId: string): SidebarChild[] {
  const params = { unterveranstaltungId }
  return [
    { name: 'Übersicht', icon: HomeIcon, route: { name: 'UnterveranstaltungDetail', params } },
    {
      name: 'Anmeldungen',
      icon: UsersIcon,
      inLeiste: true,
      route: { name: 'Ausschreibung Anmeldungen', params },
      activeFor: ['Ausschreibung Anmeldung'],
      ...offeneAnmeldungen.value,
    },
    {
      name: 'Marketingseite',
      icon: MegaphoneIcon,
      route: { name: 'Marketingseite bearbeiten', params: { ...params, abschnitt: 'kopfbereich' } },
      activeFor: ['Ausschreibung Marketingseite'],
    },
    { name: 'Programm', icon: CalendarDaysIcon, route: { name: 'Ausschreibung Programm', params } },
    {
      name: 'Anwesenheit',
      icon: ClipboardDocumentCheckIcon,
      inLeiste: true,
      route: { name: 'Ausschreibung Anwesenheit', params },
    },
    { name: 'Listen & Exporte', icon: ArrowDownTrayIcon, route: { name: 'Ausschreibung Exporte', params } },
    {
      name: 'Einstellungen',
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
  if (role.value === 'GLIEDERUNG_ADMIN' && unterveranstaltungId) {
    return gliederungNavigation(unterveranstaltungId as string)
  }
  if (role.value !== 'ADMIN' || !veranstaltungId.value) return []

  const params = { veranstaltungId: veranstaltungId.value }

  return [
    { name: 'Übersicht', icon: HomeIcon, route: { name: 'Verwaltung Veranstaltungsdetails', params } },
    {
      name: 'Anmeldungen',
      icon: UsersIcon,
      inLeiste: true,
      route: { name: 'Verwaltung Veranstaltung Anmeldungen', params },
      activeFor: ['Verwaltung Veranstaltung Anmeldung'],
      ...offeneAnmeldungen.value,
    },
    {
      name: 'Ausschreibungen',
      icon: MegaphoneIcon,
      route: { name: 'Verwaltung Veranstaltung Ausschreibungen', params },
      activeFor: ['Auschreibungen'],
    },
    { name: 'Programm', icon: CalendarDaysIcon, route: { name: 'Verwaltung Veranstaltung Programm', params } },
    {
      name: 'Anwesenheit',
      icon: ClipboardDocumentCheckIcon,
      inLeiste: true,
      route: { name: 'Verwaltung Veranstaltung Anwesenheit', params },
    },
    { name: 'Listen & Exporte', icon: ArrowDownTrayIcon, route: { name: 'Verwaltung Veranstaltung Exporte', params } },
    { name: 'Einstellungen', icon: Cog6ToothIcon, route: { name: 'Verwaltung Veranstaltung Einstellungen', params } },
  ]
})

const navigation = computed<Array<SidebarItem | DividerItem>>(() => [
  {
    type: 'SidebarItem',
    name: 'Veranstaltungen',
    route: { name: 'Dashboard' },
    icon: CalendarDaysIcon,
    visible: hasPermissionToView(['ADMIN', 'GLIEDERUNG_ADMIN']),
    childrenTitle: veranstaltung.value?.name,
    children: veranstaltungNavigation.value,
  },

  ...teilnehmendeNavigation.map(
    ({ name, icon }): SidebarItem => ({
      type: 'SidebarItem',
      name,
      icon,
      route: { name },
      visible: hasPermissionToView(['USER']),
    })
  ),

  {
    type: 'DividerItem',
    name: eigeneGliederung.value?.name ?? 'Gliederung',
    visible: hasPermissionToView(['GLIEDERUNG_ADMIN']),
  },
  {
    type: 'SidebarItem',
    name: 'Personen',
    route: { name: 'Verwaltung Personen' },
    icon: UsersIcon,
    visible: hasPermissionToView(['GLIEDERUNG_ADMIN']),
  },
  {
    type: 'SidebarItem',
    name: 'Berechtigungen',
    route: { name: 'Verwaltung Alle Zugriffsanfragen' },
    icon: LockOpenIcon,
    visible: hasPermissionToView(['GLIEDERUNG_ADMIN']),
  },

  { type: 'DividerItem', name: 'Verwaltung', visible: hasPermissionToView(['ADMIN']) },
  {
    type: 'SidebarItem',
    name: 'Personen',
    route: { name: 'Verwaltung Personen' },
    icon: UsersIcon,
    visible: hasPermissionToView(['ADMIN']),
  },
  {
    type: 'SidebarItem',
    name: 'Gliederungen',
    route: { name: 'Verwaltung Gliederungen' },
    icon: MapPinIcon,
    visible: hasPermissionToView(['ADMIN']),
  },
  {
    type: 'SidebarItem',
    name: 'Orte',
    route: { name: 'Verwaltung Orte' },
    icon: GlobeEuropeAfricaIcon,
    visible: hasPermissionToView(['ADMIN']),
  },
  {
    type: 'SidebarItem',
    name: 'Accounts',
    route: { name: 'Verwaltung Accounts' },
    icon: KeyIcon,
    visible: hasPermissionToView(['ADMIN']),
  },
  {
    type: 'SidebarItem',
    name: 'Berechtigungen',
    route: { name: 'Verwaltung Alle Zugriffsanfragen' },
    icon: LockOpenIcon,
    visible: hasPermissionToView(['ADMIN']),
  },
  {
    type: 'SidebarItem',
    name: 'Aktivität',
    route: { name: 'Verwaltung Aktivitäten' },
    icon: QueueListIcon,
    visible: hasPermissionToView(['ADMIN']),
  },

  // Wer die Verwaltung nutzt, kann trotzdem eigene Kinder angemeldet haben
  { type: 'DividerItem', name: 'Meine Familie', visible: role.value !== 'USER' && tickets.value.length > 0 },
  {
    type: 'SidebarItem',
    name: 'Tickets',
    route: { name: 'Tickets' },
    icon: TicketIcon,
    visible: role.value !== 'USER' && tickets.value.length > 0,
  },

  { type: 'DividerItem', name: 'Entwicklung', visible: hasPermissionToView(['ADMIN', 'GLIEDERUNG_ADMIN']) },
  {
    type: 'SidebarItem',
    name: 'Komponenten',
    route: { name: 'Komponenten' },
    icon: CubeIcon,
    visible: hasPermissionToView(['ADMIN']),
  },
  {
    type: 'SidebarItem',
    name: 'Mitwirkende',
    route: { name: 'Mitwirkende' },
    icon: HandThumbUpIcon,
    visible: hasPermissionToView(['ADMIN', 'GLIEDERUNG_ADMIN']),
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
      <div class="grow text-sm">Moin, {{ loggedInAccount?.person.firstname }}</div>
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
        :text="roleMapping[role].human"
        :color="roleColors[role]"
        class="text-xs"
      />
      <DarkModeSwitch class="md:hidden" />
    </div>
  </div>
</template>
