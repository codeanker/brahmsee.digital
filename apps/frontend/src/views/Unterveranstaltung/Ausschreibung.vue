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
import { computed, watch } from 'vue'

import { getJwt } from '@/helpers/session'
import ActionMenu from '@/components/UIComponents/ActionMenu.vue'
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

function exportUrl(path: string, extra: Record<string, string> = {}) {
  const params = new URLSearchParams({
    jwt: getJwt() ?? '',
    unterveranstaltungId: id.value,
    ...extra,
  })
  return `/api/export/${path}?${params}`
}

const exporte = computed(() => [
  { name: 'Teilnehmendenliste', href: exportUrl('sheet/teilnehmendenliste') },
  { name: 'Unterschriftenliste', href: exportUrl('sheet/unterschriftenliste') },
  { name: 'Verpflegung', href: exportUrl('sheet/verpflegung') },
  { name: 'Fotos', href: exportUrl('archive/photos', { mode: 'group' }) },
])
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
      <ActionMenu :items="exporte">
        <Button
          color="secondary"
          class="flex items-center"
        >
          <ArrowDownTrayIcon class="size-5" />
          <span>Exportieren</span>
        </Button>
      </ActionMenu>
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
