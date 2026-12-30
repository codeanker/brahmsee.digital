<script setup lang="ts">
import { VeranstaltungArtMapping, type RouterOutput } from '@codeanker/api'
import { dayjs, formatDateWith } from '@codeanker/helpers'
import { computed } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

import CircularProgress from '@/components/UIComponents/CircularProgress.vue'
import { loggedInAccount } from '@/composables/useAuthentication'
import type { StatusColors } from '@/helpers/getAccountStatusColors'
import { belegungInProzent } from '@/helpers/belegung'
import Badge from './Badge.vue'

type Veranstaltung = RouterOutput['veranstaltung']['list'][number]

const { veranstaltung } = defineProps<{
  veranstaltung: Veranstaltung
}>()

const eintaegig = computed(() => dayjs(veranstaltung.beginn).isSame(veranstaltung.ende, 'day'))
const dateFormat = 'dd, DD.MM.YYYY'

const isAdmin = computed(() => loggedInAccount.value?.role === 'ADMIN')

/** Gliederungen sehen hier nur ihre eigene Ausschreibung */
const ausschreibung = computed(() => (isAdmin.value ? undefined : veranstaltung.unterveranstaltungen[0]))

const plaetze = computed(() =>
  isAdmin.value ? veranstaltung.maxTeilnehmende : (ausschreibung.value?.maxTeilnehmende ?? 0)
)

const status = computed<{ text: string; color: StatusColors }>(() => {
  const now = dayjs()
  if (veranstaltung.entwurf) return { text: 'Entwurf', color: 'muted' }
  if (!isAdmin.value && !ausschreibung.value) return { text: 'Ausschreibung anlegen', color: 'warning' }
  if (now.isAfter(veranstaltung.ende, 'day')) return { text: 'Vorbei', color: 'muted' }
  if (veranstaltung.anzahlOffen > 0) return { text: `${veranstaltung.anzahlOffen} offen`, color: 'warning' }
  if (now.isBefore(veranstaltung.meldebeginn)) return { text: 'Geplant', color: 'muted' }
  if (now.isAfter(veranstaltung.meldeschluss)) return { text: 'Meldeschluss vorbei', color: 'muted' }
  if (veranstaltung.anzahlAnmeldungen >= plaetze.value) return { text: 'Ausgebucht', color: 'muted' }
  return { text: 'Anmeldung läuft', color: 'secondary' }
})

const target = computed<RouteLocationRaw>(() => {
  if (isAdmin.value) {
    return { name: 'Verwaltung Veranstaltungsdetails', params: { veranstaltungId: veranstaltung.id } }
  }
  if (ausschreibung.value) {
    return { name: 'UnterveranstaltungDetail', params: { unterveranstaltungId: ausschreibung.value.id } }
  }
  return { name: 'UnterveranstaltungCreate', params: { veranstaltungId: veranstaltung.id } }
})
</script>

<template>
  <RouterLink
    :to="target"
    class="card flex flex-col hover:border-primary-700 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-700"
  >
    <div class="flex items-start justify-between gap-4 grow">
      <div>
        <p class="mb-0 text-sm text-gray-500 dark:text-gray-400">
          {{ VeranstaltungArtMapping[veranstaltung.art].human }}
        </p>
        <h2 class="mb-1.5 text-lg font-semibold leading-snug">{{ veranstaltung.name }}</h2>
        <p class="mb-0">
          <template v-if="eintaegig">am {{ formatDateWith(veranstaltung.beginn, dateFormat) }}</template>
          <template v-else>
            von {{ formatDateWith(veranstaltung.beginn, dateFormat) }} bis
            {{ formatDateWith(veranstaltung.ende, dateFormat) }}
          </template>
        </p>
      </div>
      <CircularProgress
        class="shrink-0"
        :size="88"
        :stroke-width="9"
        :progress="belegungInProzent(veranstaltung.anzahlAnmeldungen, plaetze)"
      />
    </div>
    <div
      class="flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 dark:border-gray-700 mt-4 pt-4"
    >
      <span v-if="plaetze === 0">Noch keine Ausschreibung</span>
      <span v-else>
        <b>{{ veranstaltung.anzahlAnmeldungen }} / {{ plaetze }}</b> Plätze belegt
      </span>
      <Badge
        :text="status.text"
        :color="status.color"
      />
    </div>
  </RouterLink>
</template>
