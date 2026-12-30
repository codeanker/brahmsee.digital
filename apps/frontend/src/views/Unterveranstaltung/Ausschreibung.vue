<script setup lang="ts">
import {
  ArrowDownTrayIcon,
  DocumentTextIcon,
  InformationCircleIcon,
  LinkIcon,
  MegaphoneIcon,
  PencilSquareIcon,
  SquaresPlusIcon,
  UsersIcon,
} from '@heroicons/vue/24/outline'
import { DropdownMenuContent, DropdownMenuItem, DropdownMenuPortal, DropdownMenuRoot, DropdownMenuTrigger } from 'reka-ui'
import { computed, watch } from 'vue'

import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import RouteTabs from '@/components/UIComponents/RouteTabs.vue'
import { useAusschreibung } from '@/composables/useAusschreibung'
import { useRouteTitle } from '@/composables/useRouteTitle'

const { setTitle } = useRouteTitle()
const { id, isAdmin, ausschreibung, summary, error } = useAusschreibung()

watch(ausschreibung, () => setTitle('Ausschreibung'), { immediate: true })

const beschreibung = computed(() => {
  if (!ausschreibung.value || !summary.value) return ''
  const { BESTAETIGT, OFFEN } = summary.value.anmeldungen
  const offen = OFFEN === 1 ? '1 Anmeldung' : `${OFFEN} Anmeldungen`
  return `${BESTAETIGT} von ${ausschreibung.value.maxTeilnehmende} Plätzen bestätigt, ${offen} offen`
})

const tabs = computed(() => [
  { name: 'Übersicht', icon: InformationCircleIcon, to: { name: 'UnterveranstaltungDetail' } },
  {
    name: 'Anmeldungen',
    icon: UsersIcon,
    to: { name: 'Ausschreibung Anmeldungen' },
    count: summary.value?.anmeldungen.total,
  },
  { name: 'Marketingseite', icon: MegaphoneIcon, to: { name: 'Ausschreibung Marketingseite' } },
  {
    name: 'Dokumente',
    icon: DocumentTextIcon,
    to: { name: 'Ausschreibung Dokumente' },
    count: summary.value?.dokumente,
  },
  { name: 'Felder', icon: SquaresPlusIcon, to: { name: 'Ausschreibung Felder' }, count: summary.value?.felder },
  // Anmeldelinks umgehen Meldeschluss und Platzzahl, erstellen darf sie nur ADMIN
  ...(isAdmin.value
    ? [
        {
          name: 'Anmeldelinks',
          icon: LinkIcon,
          to: { name: 'Ausschreibung Anmeldelinks' },
          count: summary.value?.anmeldelinks,
        },
      ]
    : []),
])

const exporte = [
  { name: 'Teilnehmendenliste', path: 'sheet/teilnehmendenliste' },
  { name: 'Unterschriftenliste', path: 'sheet/unterschriftenliste' },
  { name: 'Verpflegung', path: 'sheet/verpflegung' },
  { name: 'Fotos', path: 'archive/photos', mode: 'group' },
]

function exportUrl({ path, mode }: (typeof exporte)[number]) {
  const params = new URLSearchParams({
    jwt: localStorage.getItem('jwt') ?? '',
    unterveranstaltungId: id.value,
    ...(mode ? { mode } : {}),
  })
  return `/api/export/${path}?${params}`
}
</script>

<template>
  <p
    v-if="error"
    role="alert"
  >
    Diese Ausschreibung gibt es nicht oder du hast keinen Zugriff darauf.
  </p>
  <Loading
    v-else-if="!ausschreibung"
    color="primary"
  />
  <template v-else>
    <PageHeader
      :title="ausschreibung.gliederung.name"
      :description="beschreibung"
    >
      <template #badge>
        <Badge
          :color="ausschreibung.type === 'CREW' ? 'warning' : 'muted'"
          :text="ausschreibung.type === 'CREW' ? 'Crew' : 'Gliederung'"
        />
      </template>
      <DropdownMenuRoot>
        <DropdownMenuTrigger as-child>
          <Button
            color="secondary"
            class="flex items-center"
          >
            <ArrowDownTrayIcon class="size-5" />
            <span>Exportieren</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuPortal>
          <DropdownMenuContent
            align="end"
            :side-offset="6"
            class="z-50 min-w-56 rounded-lg border border-gray-200 bg-white p-1 shadow-lg dark:border-gray-700 dark:bg-gray-900"
          >
            <DropdownMenuItem
              v-for="datei in exporte"
              :key="datei.name"
              as-child
            >
              <a
                :href="exportUrl(datei)"
                target="_blank"
                rel="noopener noreferrer"
                class="block rounded-md px-3 py-2 outline-none data-[highlighted]:bg-primary-50 dark:data-[highlighted]:bg-gray-800"
              >
                {{ datei.name }}
              </a>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenuPortal>
      </DropdownMenuRoot>
      <Button
        class="flex items-center"
        :to="{ name: 'UnterveranstaltungEdit' }"
      >
        <PencilSquareIcon class="size-5" />
        <span>Bearbeiten</span>
      </Button>
    </PageHeader>
    <RouteTabs :tabs="tabs" />
    <RouterView />
  </template>
</template>
