<script setup lang="ts">
import { CameraIcon, DocumentDuplicateIcon, UsersIcon } from '@heroicons/vue/24/outline'
import { useRoute } from 'vue-router'

import FilesExport, { type ExportedFileType } from '@/components/FilesExport.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import { useRouteTitle } from '@/composables/useRouteTitle'

const { setTitle } = useRouteTitle()
setTitle('Listen & Exporte')

const route = useRoute()

const exportParams = `jwt=${localStorage.getItem('jwt')}&veranstaltungId=${route.params.veranstaltungId}`

const files: ExportedFileType[] = [
  {
    name: 'Teilnehmendenliste',
    icon: UsersIcon,
    href: `/api/export/sheet/teilnehmendenliste?${exportParams}`,
    description: 'Liste aller Teilnehmenden',
    bgColor: 'bg-blue-600',
    hoverColor: 'hover:text-blue-700',
  },
  {
    name: 'Unterschriftenliste',
    icon: DocumentDuplicateIcon,
    href: `/api/export/sheet/unterschriftenliste?${exportParams}`,
    description: 'Unterschriftenliste für Förderungen',
    bgColor: 'bg-green-600',
    hoverColor: 'hover:text-green-700',
  },
  {
    name: 'Verpflegung',
    initial: 'VP',
    href: `/api/export/sheet/verpflegung?${exportParams}`,
    description: 'Übersicht der Verpflegungswünsche',
    bgColor: 'bg-primary-600',
    hoverColor: 'hover:text-primary-700',
  },
  {
    name: 'Fotos (Gruppiert)',
    description: 'Alle Fotos von bestätigten Teilnehmenden, gruppiert nach Veranstaltung und Ausschreibung',
    icon: CameraIcon,
    bgColor: 'bg-orange-600',
    hoverColor: 'hover:text-orange-700',
    href: `/api/export/archive/photos?${exportParams}&mode=group`,
  },
  {
    name: 'Fotos (Für automatisierte Verarbeitung)',
    description: 'Alle Fotos von bestätigten Teilnehmenden, optimiert für automatisierte Verarbeitung',
    icon: CameraIcon,
    bgColor: 'bg-orange-600',
    hoverColor: 'hover:text-orange-700',
    href: `/api/export/archive/photos?${exportParams}&mode=flat`,
  },
  {
    name: 'Rechnungsimport',
    initial: 'RE',
    href: `/api/export/csv/rechnungsimport?${exportParams}`,
    description: 'CSV-Import für bestätigte Teilnehmende (Fakturierung)',
    bgColor: 'bg-indigo-600',
    hoverColor: 'hover:text-indigo-700',
  },
]
</script>

<template>
  <PageHeader
    title="Listen & Exporte"
    description="Listen und Dateien mit den Daten dieser Veranstaltung."
  />
  <div class="max-w-4xl">
    <FilesExport :files="files" />
  </div>
</template>
