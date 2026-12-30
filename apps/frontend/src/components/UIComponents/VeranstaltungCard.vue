<script setup lang="ts">
import { ChevronRightIcon } from '@heroicons/vue/24/outline'
import { VeranstaltungArtMapping, type RouterOutput } from '@codeanker/api'
import { dayjs, formatDateWith } from '@codeanker/helpers'
import { computed } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

import CircularProgress from '@/components/UIComponents/CircularProgress.vue'
import { verwaltetVeranstaltung } from '@/composables/useRechte'
import { useBildschirm } from '@/composables/useBildschirm'
import type { StatusColors } from '@/helpers/getAccountStatusColors'
import { belegungInProzent } from '@/helpers/belegung'
import Badge from './Badge.vue'

const { veranstaltung } = defineProps<{
  veranstaltung: Veranstaltung
}>()

const { istSmartphone } = useBildschirm()

type Veranstaltung = RouterOutput['veranstaltung']['list'][number]

const eintaegig = computed(() => dayjs(veranstaltung.beginn).isSame(veranstaltung.ende, 'day'))
const dateFormat = 'dd, DD.MM.YYYY'

const verwaltend = computed(() => verwaltetVeranstaltung(veranstaltung.id))

/** Gliederungen sehen hier nur ihre eigene Ausschreibung */
const ausschreibung = computed(() => (verwaltend.value ? undefined : veranstaltung.unterveranstaltungen[0]))

const plaetze = computed(() =>
  verwaltend.value ? veranstaltung.maxTeilnehmende : (ausschreibung.value?.maxTeilnehmende ?? 0)
)

const vorbei = computed(() => dayjs().isAfter(veranstaltung.ende, 'day'))

const status = computed<{ text: string; color: StatusColors }>(() => {
  const now = dayjs()
  if (veranstaltung.entwurf) return { text: 'Entwurf', color: 'muted' }
  if (vorbei.value) return { text: 'Vergangen', color: 'muted' }
  if (veranstaltung.anzahlOffen > 0) return { text: `${veranstaltung.anzahlOffen} offen`, color: 'warning' }
  if (now.isBefore(veranstaltung.meldebeginn)) return { text: 'Geplant', color: 'muted' }
  if (now.isAfter(veranstaltung.meldeschluss)) return { text: 'Meldeschluss vorbei', color: 'muted' }
  if (veranstaltung.anzahlAnmeldungen >= plaetze.value) return { text: 'Ausgebucht', color: 'muted' }
  return { text: 'Anmeldung läuft', color: 'secondary' }
})

const target = computed<RouteLocationRaw>(() => {
  if (verwaltend.value) {
    return { name: 'Verwaltung Veranstaltungsdetails', params: { veranstaltungId: veranstaltung.id } }
  }
  return { name: 'UnterveranstaltungDetail', params: { unterveranstaltungId: ausschreibung.value?.id } }
})
</script>

<template>
  <RouterLink
    v-if="istSmartphone"
    :to="target"
    class="flex items-center justify-between gap-4 rounded-xl border border-gray-200 px-4 py-3.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-700 dark:border-gray-700"
  >
    <div class="min-w-0 text-slate-600 dark:text-gray-400">
      <p class="mb-0">{{ VeranstaltungArtMapping[veranstaltung.art].human }}</p>
      <h2 class="mb-0 text-lg font-semibold leading-snug text-primary-950 dark:text-gray-200">{{ veranstaltung.name }}</h2>
      <p class="mb-0">
        <template v-if="!eintaegig">{{ formatDateWith(veranstaltung.beginn, 'DD.MM.') }} bis </template
        >{{ formatDateWith(veranstaltung.ende, 'DD.MM.YYYY') }}
      </p>
      <p class="mb-0">
        {{
          plaetze === 0
            ? 'Noch keine Ausschreibung'
            : `${veranstaltung.anzahlAnmeldungen} / ${plaetze} Plätze belegt`
        }}
      </p>
    </div>
    <CircularProgress
      class="shrink-0 [&_p]:text-sm"
      :size="68"
      :stroke-width="8"
      :progress="belegungInProzent(veranstaltung.anzahlAnmeldungen, plaetze)"
    />
  </RouterLink>
  <RouterLink
    v-else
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
        <b>{{ veranstaltung.anzahlAnmeldungen }} / {{ plaetze }}</b>
        {{ !verwaltend && veranstaltung.anzahlOffen > 0 ? `Plätze, ${veranstaltung.anzahlOffen} offen` : 'Plätze belegt' }}
      </span>
      <span
        v-if="!verwaltend && !vorbei"
        class="-my-1.5 flex items-center gap-2.5 rounded-lg bg-primary-200 px-[15px] py-2 font-semibold text-primary-800"
      >
        Öffnen
        <ChevronRightIcon
          class="size-4"
          aria-hidden="true"
        />
      </span>
      <Badge
        v-else
        :text="status.text"
        :color="status.color"
      />
    </div>
  </RouterLink>
</template>
