<script setup lang="ts">
import {
  ArrowRightOnRectangleIcon,
  CalendarDaysIcon,
  CubeIcon,
  KeyIcon,
  GlobeEuropeAfricaIcon,
  HandThumbUpIcon,
  MapPinIcon,
  MegaphoneIcon,
  QueueListIcon,
  UsersIcon,
  LockOpenIcon,
} from '@heroicons/vue/24/outline'
import { computed } from 'vue'

import SidebarItems, { type DividerItem, type SidebarChild, type SidebarItem } from './SidebarItems.vue'

import UserLogo from '@/components/UIComponents/UserLogo.vue'
import { useAktiveVeranstaltung } from '@/composables/useAktiveVeranstaltung'
import { useAnmeldungenCount } from '@/composables/useAnmeldungenCount'
import { loggedInAccount, logout } from '@/composables/useAuthentication'
import { useAssets } from '@/composables/useAssets'
import Badge from '@/components/UIComponents/Badge.vue'
import { roleMapping } from '@codeanker/api'
import { roleColors } from '@/helpers/constants'

const { logoSmall } = useAssets()

const role = computed(() => loggedInAccount.value?.role ?? 'USER')

const hasPermissionToView = (permissions: string[]) => {
  return permissions.includes(role.value)
}

const { veranstaltungId, veranstaltung } = useAktiveVeranstaltung()
const { data: anmeldungen } = useAnmeldungenCount(() =>
  role.value === 'ADMIN' && veranstaltungId.value
    ? { type: 'veranstaltung', veranstaltungId: veranstaltungId.value }
    : undefined
)

/** Bereiche der geöffneten Veranstaltung */
const veranstaltungNavigation = computed<SidebarChild[]>(() => {
  if (role.value !== 'ADMIN' || !veranstaltungId.value) return []

  const params = { veranstaltungId: veranstaltungId.value }
  const offen = anmeldungen.value?.OFFEN ?? 0

  return [
    { name: 'Übersicht', route: { name: 'Verwaltung Veranstaltungsdetails', params } },
    {
      name: 'Anmeldungen',
      route: { name: 'Verwaltung Veranstaltung Anmeldungen', params },
      activeFor: ['Verwaltung Veranstaltung Anmeldung'],
      badge: offen > 0 ? offen.toString() : undefined,
      badgeTitle: `${offen} offen`,
    },
    {
      name: 'Ausschreibungen',
      route: { name: 'Verwaltung Veranstaltung Ausschreibungen', params },
      activeFor: ['Auschreibungen'],
    },
    {
      name: 'Programm',
      route: { name: 'Verwaltung Veranstaltung Programm', params },
      activeFor: ['Verwaltung Programmpunkt erstellen', 'Verwaltung Programmpunkt bearbeiten'],
    },
    { name: 'Listen & Exporte', route: { name: 'Verwaltung Veranstaltung Exporte', params } },
    {
      name: 'Einstellungen',
      route: { name: 'Verwaltung Veranstaltung Einstellungen', params },
      activeFor: [
        'Verwaltung Custom Field erstellen',
        'Verwaltung Custom Field bearbeiten',
        'Veranstaltung Custom Fields sortieren',
      ],
    },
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

  { type: 'DividerItem', name: 'Meine Daten', visible: hasPermissionToView(['USER']) },
  {
    type: 'SidebarItem',
    name: 'Personen',
    route: { name: 'Meine Personen' },
    icon: UsersIcon,
    visible: hasPermissionToView(['USER']),
  },
  {
    type: 'SidebarItem',
    name: 'Anmeldungen',
    route: { name: 'Meine Anmeldungen' },
    icon: UsersIcon,
    visible: hasPermissionToView(['USER']),
  },
  {
    type: 'SidebarItem',
    name: 'Gliederungsanfrage',
    route: { name: 'Gliederungsanfrage' },
    icon: LockOpenIcon,
    visible: hasPermissionToView(['USER']),
  },

  { type: 'DividerItem', name: 'Gliederung', visible: hasPermissionToView(['GLIEDERUNG_ADMIN']) },
  {
    type: 'SidebarItem',
    name: 'Ausschreibungen',
    route: { name: 'UnterveranstaltungList' },
    icon: MegaphoneIcon,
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
    route: { name: 'Verwaltung Alle Personen' },
    icon: UsersIcon,
    visible: hasPermissionToView(['ADMIN']),
  },
  {
    type: 'SidebarItem',
    name: 'Gliederungen',
    route: { name: 'Verwaltung Alle Gliederungen' },
    icon: MapPinIcon,
    visible: hasPermissionToView(['ADMIN']),
  },
  {
    type: 'SidebarItem',
    name: 'Orte',
    route: { name: 'Verwaltung Alle Orte' },
    icon: GlobeEuropeAfricaIcon,
    visible: hasPermissionToView(['ADMIN']),
  },
  {
    type: 'SidebarItem',
    name: 'Accounts',
    route: { name: 'Verwaltung Alle Accounts' },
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
  <div class="h-full flex flex-col text-primary-900 dark:text-gray-200 font-medium">
    <!-- Sidebar Header -->
    <div class="mb-3 px-4 py-[9px] relative text-white bg-primary-700 w-full rounded-lg text-right text-[15px]">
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

    <Badge
      :text="roleMapping[role].human"
      :color="roleColors[role]"
      class="text-xs mt-4 w-fit mx-auto"
    />
  </div>
</template>
