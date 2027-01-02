<script setup lang="ts">
import {
  ArrowDownTrayIcon,
  DocumentTextIcon,
  EyeIcon,
  InformationCircleIcon,
  LinkIcon,
  MegaphoneIcon,
  PencilSquareIcon,
  SquaresPlusIcon,
  UsersIcon,
} from '@heroicons/vue/24/outline'
import { computed, watch } from 'vue'

import { mehrzahl } from '@/helpers/mehrzahl'
import { festeFelder } from '@/components/CustomFields/festeFelder'
import { getJwt } from '@/helpers/session'
import ActionMenu from '@/components/UIComponents/ActionMenu.vue'
import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import RouteTabs, { type Reiter } from '@/components/UIComponents/RouteTabs.vue'
import { useAusschreibung } from '@/composables/useAusschreibung'
import { useRouteTitle } from '@/composables/useRouteTitle'
import type { Recht } from '@codeanker/api'

const { setTitle } = useRouteTitle()
const { id, verwaltend, darfHier, ausschreibung, summary, error } = useAusschreibung()

// Gliederungen finden die Bereiche im Menü, jede Seite hat dort ihren eigenen Kopf
watch(ausschreibung, () => verwaltend.value && setTitle('Ausschreibung'), { immediate: true })

const istCrew = computed(() => ausschreibung.value?.type === 'CREW')
const beschreibung = computed(() => {
  if (!ausschreibung.value || !summary.value) return ''
  const { BESTAETIGT, OFFEN } = summary.value.anmeldungen
  if (istCrew.value) return `${mehrzahl(BESTAETIGT, 'Person', 'Personen')} bestätigt`
  const offen = OFFEN === 1 ? '1 Anmeldung' : `${OFFEN} Anmeldungen`
  return `${BESTAETIGT} von ${ausschreibung.value.maxTeilnehmende} Plätzen bestätigt, ${offen} offen`
})

const alleTabs = computed<(Reiter & { recht?: Recht })[]>(() => [
  { name: 'Übersicht', icon: InformationCircleIcon, to: { name: 'UnterveranstaltungDetail' } },
  {
    name: 'Anmeldungen',
    icon: UsersIcon,
    to: { name: 'Ausschreibung Anmeldungen' },
    recht: 'anmeldungen.ansehen',
    count: summary.value?.anmeldungen.total,
  },
  // Die Crew kommt über den Link zum Formular, eine Marketingseite braucht sie nicht
  ...(istCrew.value
    ? []
    : [
        {
          name: 'Marketingseite',
          icon: MegaphoneIcon,
          to: { name: 'Ausschreibung Marketingseite' },
          recht: 'ausschreibungen.ansehen' as const,
        },
      ]),
  {
    name: 'Dokumente',
    icon: DocumentTextIcon,
    to: { name: 'Ausschreibung Dokumente' },
    recht: 'ausschreibungen.ansehen',
    count: summary.value?.dokumente,
  },
  {
    name: 'Felder',
    icon: SquaresPlusIcon,
    to: { name: 'Ausschreibung Felder' },
    count: summary.value && ausschreibung.value && summary.value.felder + festeFelder(ausschreibung.value).length,
    recht: 'einstellungen.ansehen',
  },
  {
    name: 'Anmeldelinks',
    icon: LinkIcon,
    to: { name: 'Ausschreibung Anmeldelinks' },
    count: summary.value?.anmeldelinks,
    recht: 'einstellungen.ansehen',
  },
])
const tabs = computed(() => alleTabs.value.filter(({ recht }) => !recht || darfHier(recht)))

function exportUrl(path: string, extra: Record<string, string> = {}) {
  const params = new URLSearchParams({
    jwt: getJwt() ?? '',
    unterveranstaltungId: id.value,
    ...extra,
  })
  return `/api/export/${path}?${params}`
}

const exporte = computed(() => [
  ...(darfHier('exporte.adressen')
    ? [
        { name: 'Teilnehmendenliste', href: exportUrl('sheet/teilnehmendenliste') },
        { name: 'Unterschriftenliste', href: exportUrl('sheet/unterschriftenliste') },
      ]
    : []),
  { name: 'Verpflegung', href: exportUrl('sheet/verpflegung') },
  ...(ausschreibung.value?.veranstaltung.fotoAbfragen
    ? [{ name: 'Fotos', href: exportUrl('archive/photos', { mode: 'group' }) }]
    : []),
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
  <RouterView v-else-if="!verwaltend" />
  <template v-else>
    <PageHeader
      :title="istCrew ? 'CREW' : ausschreibung.gliederung.name"
      :description="beschreibung"
    >
      <template #badge>
        <Badge
          :color="istCrew ? 'warning' : 'muted'"
          :text="istCrew ? 'CREW' : 'Gliederung'"
        />
      </template>
      <Button
        v-if="istCrew"
        color="secondary"
        class="flex items-center"
        :to="{ name: 'Public Anmeldung', params: { unterveranstaltungId: ausschreibung.id } }"
      >
        <EyeIcon class="size-5" />
        <span>Anmeldeformular ansehen</span>
      </Button>
      <ActionMenu
        v-else-if="darfHier('exporte.ansehen')"
        :items="exporte"
      >
        <Button
          color="secondary"
          class="flex items-center"
        >
          <ArrowDownTrayIcon class="size-5" />
          <span>Exportieren</span>
        </Button>
      </ActionMenu>
      <Button
        v-if="darfHier('ausschreibungen.bearbeiten')"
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
