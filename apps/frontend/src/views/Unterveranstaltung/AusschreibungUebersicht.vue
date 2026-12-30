<script setup lang="ts">
import { PencilSquareIcon } from '@heroicons/vue/24/outline'
import { computed } from 'vue'

import CircularProgress from '@/components/UIComponents/CircularProgress.vue'
import InfoList from '@/components/UIComponents/InfoList.vue'
import SanitizedHtml from '@/components/UIComponents/SanitizedHtml.vue'
import UserLogo from '@/components/UIComponents/UserLogo.vue'
import { useAusschreibung } from '@/composables/useAusschreibung'
import { belegungInProzent } from '@/helpers/belegung'
import { getAnmeldungStatusColor } from '@/helpers/getAnmeldungStatusColors'
import { AnmeldungStatusMapping } from '@codeanker/api'
import { formatCurrency, formatDateWith } from '@codeanker/helpers'
import GliederungUebersicht from './gliederung/GliederungUebersicht.vue'

const { ausschreibung, summary, verwaltend, darfHier } = useAusschreibung()

const dateFormat = 'D. MMMM YYYY'

const infos = computed(() => {
  if (!ausschreibung.value) return []
  const { gliederung, veranstaltung, meldebeginn, meldeschluss, teilnahmegebuehr, maxTeilnehmende } =
    ausschreibung.value
  return [
    { title: 'Gliederung', value: gliederung.name },
    {
      title: 'Zeitraum',
      value: `${formatDateWith(veranstaltung.beginn, dateFormat)} bis ${formatDateWith(veranstaltung.ende, dateFormat)}`,
    },
    { title: 'Meldebeginn', value: formatDateWith(meldebeginn, dateFormat) },
    { title: 'Meldeschluss', value: formatDateWith(meldeschluss, dateFormat) },
    { title: 'Ort', value: veranstaltung.ort?.name ?? '' },
    { title: 'Teilnahmebeitrag', value: formatCurrency(teilnahmegebuehr) },
    { title: 'Plätze', value: String(maxTeilnehmende) },
    { title: 'Zielgruppe', value: veranstaltung.zielgruppe ?? '' },
  ]
})

const bedingungen = computed(() =>
  [
    { title: 'Bedingungen der Gliederung', html: ausschreibung.value?.bedingungen, editable: true },
    { title: 'Öffentliche Teilnahmebedingungen', html: ausschreibung.value?.veranstaltung.teilnahmeBedingungenPublic },
    { title: 'Interne Teilnahmebedingungen', html: ausschreibung.value?.veranstaltung.teilnahmeBedingungen },
    { title: 'Datenschutz', html: ausschreibung.value?.veranstaltung.datenschutz },
  ].filter(({ html, editable }) => editable || html)
)

const status = ['OFFEN', 'BESTAETIGT', 'STORNIERT', 'ABGELEHNT'] as const
</script>

<template>
  <GliederungUebersicht v-if="!verwaltend" />
  <div
    v-else-if="ausschreibung"
    class="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_300px] gap-5 items-start"
  >
    <div class="flex flex-col gap-5 min-w-0">
      <section class="card">
        <div class="flex justify-between gap-3 mb-4">
          <h2 class="text-lg font-semibold mb-0">Angaben</h2>
          <RouterLink
            v-if="darfHier('ausschreibungen.bearbeiten')"
            :to="{ name: 'UnterveranstaltungEdit' }"
            aria-label="Angaben bearbeiten"
            class="text-gray-500 hover:text-primary-700 dark:text-gray-400"
          >
            <PencilSquareIcon class="size-5" />
          </RouterLink>
        </div>
        <div><InfoList :infos="infos" /></div>
      </section>

      <section
        v-for="{ title, html, editable } in bedingungen"
        :key="title"
        class="card"
      >
        <div class="flex justify-between gap-3 mb-4">
          <h2 class="text-lg font-semibold mb-0">{{ title }}</h2>
          <RouterLink
            v-if="editable"
            :to="{ name: 'UnterveranstaltungEdit' }"
            :aria-label="`${title} bearbeiten`"
            class="text-gray-500 hover:text-primary-700 dark:text-gray-400"
          >
            <PencilSquareIcon class="size-5" />
          </RouterLink>
        </div>
        <SanitizedHtml
          v-if="html"
          class="prose dark:prose-invert"
          :html="html"
        />
        <p
          v-else
          class="text-gray-500 dark:text-gray-400 mb-0"
        >
          Noch keine Bedingungen hinterlegt.
        </p>
      </section>
    </div>

    <div
      v-if="summary"
      class="flex flex-col gap-5"
    >
      <section class="card">
        <div class="flex justify-between items-baseline gap-3 mb-4">
          <h2 class="text-lg font-semibold mb-0">Belegung</h2>
          <RouterLink
            :to="{ name: 'Ausschreibung Anmeldungen' }"
            class="text-primary-700 dark:text-primary-400 underline"
          >
            Zu den Anmeldungen
          </RouterLink>
        </div>
        <div class="flex items-center gap-5 mb-4">
          <CircularProgress
            :size="104"
            :stroke-width="11"
            :progress="belegungInProzent(summary.anmeldungen.BESTAETIGT, ausschreibung.maxTeilnehmende)"
          />
          <p class="mb-0">
            <span class="block text-2xl font-bold"
              >{{ summary.anmeldungen.BESTAETIGT }} / {{ ausschreibung.maxTeilnehmende }}</span
            >
            <span class="text-gray-500 dark:text-gray-400">Plätze belegt</span>
          </p>
        </div>
        <dl class="mb-0">
          <div
            v-for="name in status"
            :key="name"
            class="flex items-center gap-2 border-t border-gray-200 dark:border-gray-700 py-2"
          >
            <span
              class="size-2.5 rounded-full shrink-0"
              :class="`bg-${getAnmeldungStatusColor(name)}-600`"
              aria-hidden="true"
            />
            <dt class="grow font-normal">{{ AnmeldungStatusMapping[name].human }}</dt>
            <dd class="font-semibold mb-0">{{ summary.anmeldungen[name] }}</dd>
          </div>
        </dl>
      </section>

      <section class="card">
        <h2 class="text-lg font-semibold mb-4">Verantwortlich</h2>
        <p
          v-if="summary.verantwortliche.length === 0"
          class="text-gray-500 dark:text-gray-400 mb-0"
        >
          Für diese Gliederung hat noch niemand Zugriff.
        </p>
        <ul class="flex flex-col gap-3">
          <li
            v-for="person in summary.verantwortliche"
            :key="person.id"
            class="flex items-center gap-3"
          >
            <UserLogo
              :name="person.name"
              css-classes="size-9 shrink-0"
            />
            <span class="min-w-0">
              <span class="block font-medium">{{ person.name }}</span>
              <a
                :href="`mailto:${person.email}`"
                class="block text-sm text-gray-500 dark:text-gray-400 break-all"
                >{{ person.email }}</a
              >
            </span>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>
