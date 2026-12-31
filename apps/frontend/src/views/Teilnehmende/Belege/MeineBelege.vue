<script setup lang="ts">
import { formatCent, formatDate } from '@codeanker/helpers'
import { ArrowUpTrayIcon, CameraIcon, TruckIcon } from '@heroicons/vue/24/outline'
import { useTemplateRef } from 'vue'
import { useRouter } from 'vue-router'

import BelegBild from '@/components/Belege/BelegBild.vue'
import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import { useRouteTitle } from '@/composables/useRouteTitle'
import BelegAufnahme from './BelegAufnahme.vue'
import { neueDatei, useEigeneBelege, type EigenerBeleg } from './useEigeneBelege'

/** Alle Belege, die der Account abgelegt oder eingereicht hat */
const { setTitle } = useRouteTitle()
setTitle('Meine Belege')

const router = useRouter()
const { data, veranstaltungen } = useEigeneBelege()

const staende = {
  GESAMMELT: { text: 'Gesammelt', color: 'muted' },
  ZU_PRUEFEN: { text: 'Zu prüfen', color: 'warning' },
  GEBUCHT: { text: 'Gebucht', color: 'secondary' },
  ABGELEHNT: { text: 'Abgelehnt', color: 'danger' },
} as const
const name = ({ betreff }: EigenerBeleg) => betreff || 'Beleg ohne Notiz'
const angaben = ({ datum, betrag }: EigenerBeleg) => [formatDate(datum), betrag !== null && formatCent(betrag)].filter(Boolean).join(', ')

const kamera = useTemplateRef('kamera')
const auswahl = useTemplateRef('auswahl')
function aufgenommen(datei: File) {
  neueDatei.value = datei
  void router.push({ name: 'Neuer Beleg' })
}
</script>

<template>
  <PageHeader
    title="Meine Belege"
    description="Jetzt fotografieren, später zuordnen."
  />
  <Loading v-if="!data" />
  <div
    v-else
    class="max-w-3xl"
  >
    <p v-if="veranstaltungen.length === 0">Belege kannst du abgeben, sobald du als Crew bestätigt bist.</p>
    <div
      v-else
      class="mb-5 flex flex-col gap-2.5 sm:flex-row"
    >
      <Button
        class="flex items-center justify-center"
        gross
        @click="kamera?.oeffnen()"
      >
        <CameraIcon class="size-5" />
        <span>Beleg fotografieren</span>
      </Button>
      <Button
        color="secondary"
        class="flex items-center justify-center"
        gross
        @click="auswahl?.oeffnen()"
      >
        <ArrowUpTrayIcon class="size-5" />
        <span>Foto oder PDF hochladen</span>
      </Button>
      <BelegAufnahme
        ref="kamera"
        kamera
        @datei="aufgenommen"
      />
      <BelegAufnahme
        ref="auswahl"
        @datei="aufgenommen"
      />
    </div>
    <p
      v-if="veranstaltungen.length > 0 && data.belege.length === 0"
      class="text-slate-600 dark:text-gray-400"
    >
      Noch hast du keine Belege abgelegt.
    </p>
    <ul
      v-else-if="data.belege.length > 0"
      class="mb-5 border-t border-gray-200 dark:border-gray-700"
    >
      <li
        v-for="beleg in data.belege"
        :key="beleg.id"
        class="border-b border-gray-200 dark:border-gray-700"
      >
        <component
          :is="beleg.stand === 'GESAMMELT' ? 'RouterLink' : 'div'"
          v-bind="beleg.stand === 'GESAMMELT' ? { to: { name: 'Auslage einreichen', params: { belegId: beleg.id } } } : {}"
          class="flex items-center gap-3.5 py-3"
        >
          <BelegBild
            class="h-[58px] w-[52px] shrink-0 overflow-hidden rounded-lg !p-1.5"
            :datei="beleg.datei"
            klein
          />
          <span class="min-w-0 grow">
            <span class="block font-medium">{{ name(beleg) }}</span>
            <span class="block text-sm text-slate-600 dark:text-gray-400">{{ angaben(beleg) }}</span>
            <span
              v-if="beleg.grund"
              class="block text-sm"
              >{{ beleg.grund }}</span
            >
          </span>
          <Badge v-bind="staende[beleg.stand]" />
        </component>
      </li>
    </ul>
    <Button
      v-if="data.formularId"
      color="outline"
      class="inline-flex items-center justify-center max-sm:w-full"
      gross
      :to="{ name: 'Reisekosten Formular', params: { freigabeId: data.formularId } }"
    >
      <TruckIcon class="size-5" />
      <span>Reisekostenformular ausfüllen</span>
    </Button>
  </div>
</template>
