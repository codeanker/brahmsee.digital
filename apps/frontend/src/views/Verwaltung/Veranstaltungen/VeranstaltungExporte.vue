<script setup lang="ts">
import {
  ArrowDownTrayIcon,
  CakeIcon,
  CameraIcon,
  DocumentDuplicateIcon,
  HomeModernIcon,
  ReceiptPercentIcon,
  UsersIcon,
} from '@heroicons/vue/24/outline'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { useTimeoutFn } from '@vueuse/core'
import { computed, ref, type Component } from 'vue'
import { useRoute } from 'vue-router'

import { apiClient } from '@/api'
import { exportLink } from '@/helpers/exportLink'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import Badge from '@/components/UIComponents/Badge.vue'
import Card from '@/components/UIComponents/Card.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import { useAktiveVeranstaltung } from '@/composables/useAktiveVeranstaltung'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { wann } from '@/helpers/wann'
import { AnmeldungStatusMapping, getEnumOptions, type AnmeldungStatus, type Recht, type RouterInput } from '@codeanker/api'

const { setTitle } = useRouteTitle()
setTitle('Listen & Exporte')

const route = useRoute()
const { veranstaltungId, veranstaltung, verwaltend, darfHier } = useAktiveVeranstaltung()

type Alter = NonNullable<RouterInput['veranstaltung']['exporte']['alter']>

// Die Auswahlliste kennt keinen leeren Wert, deshalb steht „alle“ für keine Einschränkung
const ausschreibung = ref((route.params.unterveranstaltungId as string | undefined) ?? 'alle')
const status = ref<AnmeldungStatus | 'alle'>('BESTAETIGT')
const alter = ref<Alter | 'alle'>('alle')
const ohneAlle = <T extends string>(value: T | 'alle') => (value === 'alle' ? undefined : (value as T))

const auswahl = computed(() => ({
  veranstaltungId: veranstaltungId.value!,
  unterveranstaltungId: ohneAlle(ausschreibung.value),
  status: ohneAlle(status.value),
  alter: ohneAlle(alter.value),
}))

const { data: ausschreibungen } = useQuery({
  queryKey: ['unterveranstaltung', 'auswahl', veranstaltungId],
  queryFn: () => apiClient.veranstaltung.ausschreibungen.query({ veranstaltungId: veranstaltungId.value! }),
  enabled: computed(() => !!veranstaltungId.value),
})
const { data, refetch } = useQuery({
  queryKey: ['veranstaltung', 'exporte', auswahl],
  queryFn: () => apiClient.veranstaltung.exporte.query(auswahl.value),
  enabled: computed(() => !!veranstaltungId.value),
  placeholderData: keepPreviousData,
})

const ausschreibungOptionen = computed(() => [
  { value: 'alle', label: `Alle ${ausschreibungen.value?.length ?? ''} Ausschreibungen` },
  ...(ausschreibungen.value ?? []).map(({ id, type, gliederung }) => ({
    value: id,
    label: type === 'CREW' ? `CREW (${gliederung.name})` : gliederung.name,
  })),
])
const statusOptionen = [
  { value: 'alle', label: 'Alle' },
  ...getEnumOptions(AnmeldungStatusMapping).map(({ value, label }) => ({ value, label })),
]
const alterOptionen: { value: Alter | 'alle'; label: string }[] = [
  { value: 'alle', label: 'Alle' },
  { value: 'UNTER_16', label: 'Unter 16' },
  { value: 'UNTER_18', label: '16 und 17' },
  { value: 'AB_18', label: 'Ab 18' },
]

type Datei = {
  name: string
  text: string
  format: string
  icon: Component
  farbe: string
  pfad: string
  mode?: string
  recht: Recht
  /** Nur, wenn die Veranstaltung ein Foto abfragt */
  nurMitFoto?: boolean
  /** Nur mit einer Rolle für die ganze Veranstaltung */
  nurGanze?: boolean
}

// Die letzten beiden Dateien gehen an Programme des Landesverbands
const alleDateien: Datei[] = [
  {
    name: 'Teilnehmendenliste',
    text: 'Liste aller Teilnehmenden',
    format: 'Excel',
    icon: UsersIcon,
    farbe: 'bg-blue-600',
    pfad: 'sheet/teilnehmendenliste',
    recht: 'exporte.adressen',
  },
  {
    name: 'Unterschriftenliste',
    text: 'Unterschriftenliste für Förderungen',
    format: 'Excel',
    icon: DocumentDuplicateIcon,
    farbe: 'bg-primary-700',
    pfad: 'sheet/unterschriftenliste',
    recht: 'exporte.adressen',
  },
  {
    name: 'Verpflegung',
    text: 'Übersicht der Verpflegungswünsche',
    format: 'Excel',
    icon: CakeIcon,
    farbe: 'bg-primary-700',
    pfad: 'sheet/verpflegung',
    recht: 'exporte.ansehen',
  },
  {
    name: 'Belegungsplan',
    text: 'Häuser, Zimmer und Zelte mit Gliederung und Personenzahl',
    format: 'Excel',
    icon: HomeModernIcon,
    farbe: 'bg-teal-700',
    pfad: 'sheet/belegungsplan',
    recht: 'unterbringung.ansehen',
    nurGanze: true,
  },
  {
    name: 'Fotos, gruppiert',
    text: 'Alle Fotos, geordnet nach Ausschreibung',
    format: 'ZIP',
    icon: CameraIcon,
    farbe: 'bg-orange-700',
    pfad: 'archive/photos',
    mode: 'group',
    nurMitFoto: true,
    recht: 'exporte.ansehen',
  },
  {
    name: 'Fotos für die Weiterverarbeitung',
    text: 'Alle Fotos in einem Ordner, einheitlich benannt',
    format: 'ZIP',
    icon: CameraIcon,
    farbe: 'bg-orange-700',
    pfad: 'archive/photos',
    mode: 'flat',
    nurMitFoto: true,
    recht: 'exporte.bearbeiten',
    nurGanze: true,
  },
  {
    name: 'Rechnungsimport',
    text: 'CSV-Datei für die Fakturierung, immer nur mit bestätigten Personen',
    format: 'CSV',
    icon: ReceiptPercentIcon,
    farbe: 'bg-indigo-600',
    pfad: 'csv/rechnungsimport',
    recht: 'exporte.adressen',
    nurGanze: true,
  },
]

const dateien = computed(() =>
  alleDateien.filter(
    ({ recht, nurGanze, nurMitFoto }) =>
      (!nurGanze || verwaltend.value) && (!nurMitFoto || veranstaltung.value?.fotoAbfragen) && darfHier(recht)
  )
)

const href = (pfad: string, mode?: string) => exportLink(pfad, { ...auswahl.value, mode })

// Den Download übernimmt der Browser. Kurz danach steht er im Protokoll.
const { start: aktualisieren } = useTimeoutFn(() => refetch(), 1500, { immediate: false })
</script>

<template>
  <PageHeader
    title="Listen & Exporte"
    description="Alle Listen mit den aktuellen Daten der Veranstaltung"
  />
  <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-detail">
    <div class="flex min-w-0 flex-col gap-5">
      <Card
        title="Auswahl"
        :description="`Gilt für alle Listen auf dieser Seite. ${data?.anzahl === 1 ? '1 Person ist' : `${data?.anzahl ?? 0} Personen sind`} enthalten.`"
      >
        <div
          class="felder-zeile"
        >
          <BasicSelect
            v-if="verwaltend"
            v-model="ausschreibung"
            label="Ausschreibung"
            :options="ausschreibungOptionen"
          />
          <BasicSelect
            v-model="status"
            label="Status"
            :options="statusOptionen"
          />
          <BasicSelect
            v-model="alter"
            label="Alter"
            :options="alterOptionen"
          />
        </div>
      </Card>

      <ul class="flex flex-col gap-3">
        <li
          v-for="{ name, text, format, icon, farbe, pfad, mode } in dateien"
          :key="name"
          class="flex min-h-[84px] overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700"
        >
          <span
            class="flex w-[68px] shrink-0 items-center justify-center text-white"
            :class="farbe"
          >
            <component
              :is="icon"
              class="size-6"
              aria-hidden="true"
            />
          </span>
          <span class="flex min-w-0 grow flex-col justify-center px-4 py-3.5">
            <b class="font-semibold">{{ name }}</b>
            <span class="text-gray-600 dark:text-gray-400">{{ text }}</span>
          </span>
          <span class="flex items-center gap-2.5 pr-3.5">
            <Badge :text="format" />
            <a
              :href="href(pfad, mode)"
              download
              class="inline-flex size-10 items-center justify-center rounded-lg border border-gray-200 text-primary-950 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
              :aria-label="`${name} herunterladen`"
              title="Herunterladen"
              @click="aktualisieren()"
            >
              <ArrowDownTrayIcon class="size-5" />
            </a>
          </span>
        </li>
      </ul>
    </div>

    <Card title="Zuletzt heruntergeladen">
      <ul v-if="data && data.zuletzt.length > 0">
        <li
          v-for="{ id, name, person, createdAt } in data.zuletzt"
          :key="id"
          class="border-t border-gray-200 py-2.5 last:pb-0 dark:border-gray-700"
        >
          <span class="flex justify-between gap-3">
            <b class="min-w-0 font-semibold">{{ name }}</b>
            <span class="shrink-0 text-gray-600 dark:text-gray-400">{{ wann(createdAt) }}</span>
          </span>
          <span class="text-sm text-gray-600 dark:text-gray-400">{{ person ?? 'Gelöschter Account' }}</span>
        </li>
      </ul>
      <p
        v-else
        class="mb-0 text-gray-600 dark:text-gray-400"
      >
        Noch nichts heruntergeladen.
      </p>
    </Card>
  </div>
</template>
