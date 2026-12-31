<script setup lang="ts">
import { formatCent, formatDate } from '@codeanker/helpers'
import { PlusIcon, TruckIcon } from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { apiClient } from '@/api'
import { abrechnungStaende } from '@/components/Reisekosten/staende'
import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import Hinweis from '@/components/UIComponents/Hinweis.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import SchrittKopf from '@/components/UIComponents/SchrittKopf.vue'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { satzFuer, type Abrechnung } from './formular'
import ReisekostenFormular from './ReisekostenFormular.vue'

/** Persönliches Reisekostenformular eines Crewmitglieds, der Link dazu kommt per E-Mail */
const { setTitle } = useRouteTitle()
setTitle('Reisekosten')

const route = useRoute()
const router = useRouter()
const freigabeId = computed(() => String(route.params.freigabeId))
const { data: formular } = useQuery({
  queryKey: ['reisekosten', 'eigene', freigabeId],
  queryFn: () => apiClient.reisekosten.eigene.query({ freigabeId: freigabeId.value }),
  enabled: computed(() => !!route.params.freigabeId),
  meta: { seite: true },
})

const istOffen = ({ stand }: Abrechnung) => stand === 'ENTWURF' || stand === 'ZURUECKGEGEBEN'
const offene = computed(() => formular.value?.abrechnungen.filter(istOffen) ?? [])
const erledigte = computed(() => formular.value?.abrechnungen.filter((abrechnung) => !istOffen(abrechnung)) ?? [])
/** Ohne Erlaubnis für weitere Fahrten gibt es je Verkehrsmittel eine Abrechnung */
const arten = computed(() =>
  (['AUTO', 'BAHN'] as const).filter(
    (art) => formular.value?.weitereFahrten || !formular.value?.abrechnungen.some((a) => a.art === art && a.stand !== 'ABGELEHNT')
  )
)

const neu = ref(false)
const gewaehlt = ref<string>()
const aktuelle = computed(() =>
  neu.value ? undefined : (offene.value.find(({ id }) => id === gewaehlt.value) ?? offene.value[0])
)
const zeigtFormular = computed(
  () => !!formular.value?.erlaubt && (!!aktuelle.value || (arten.value.length > 0 && (neu.value || erledigte.value.length === 0)))
)
function oeffne(id: string | undefined) {
  gewaehlt.value = id
  neu.value = id === undefined
}

const satz = computed(() => {
  if (!formular.value) return { titel: '', text: '' }
  const { saetze, vorlage, material, von, transportiert } = formular.value
  const gilt = satzFuer(saetze, vorlage.hinfahrtAm ?? undefined)
  if (material) {
    const jeKm = formatCent(gilt?.materialJeKm ?? 0)
    return {
      titel: `Du bekommst ${jeKm} je km`,
      kurz: `Materialtransport, ${jeKm} je km`,
      text: `${von ?? 'Die Veranstaltungsleitung'} hat dich für den Materialtransport freigegeben${transportiert ? `: ${transportiert}` : ''}.`,
    }
  }
  const stufen = gilt?.stufen ?? []
  const teile = stufen.map(({ bis, betrag }, i) =>
    bis === null ? `${i === 0 ? '' : 'danach '}${formatCent(betrag)}` : `bis ${bis} km ${formatCent(betrag)}`
  )
  const einheit = gilt?.festerBetrag ? 'als fester Betrag' : 'je km'
  const bezug = gilt?.jeHinUndRueck ? 'gerechnet für Hin- und Rückfahrt zusammen' : 'gerechnet je Richtung'
  return {
    titel: 'Kilometerpauschale, gestaffelt',
    kurz: 'Kilometerpauschale, gestaffelt',
    text: `Du bekommst ${teile.join(', ')} ${einheit}, ${bezug}. Bahn und Bus werden laut Beleg erstattet.`,
  }
})
const streckenname = ({ fahrten }: Abrechnung) =>
  fahrten
    .map(({ orte }) => [orte[0], orte.at(-1)].map((ort) => ort?.ort || ort?.text || '?').join(' nach '))
    .filter((name, i, alle) => alle.indexOf(name) === i)
    .join('; ')
const zurueck = () => router.push({ name: 'Start' })
</script>

<template>
  <Loading v-if="!formular" />
  <div
    v-else
    class="schritt-seite"
  >
    <PageHeader
      class="max-md:hidden"
      :title="`Reisekosten für ${formular.person}`"
      :description="`${formular.veranstaltung.name}, Crew`"
    />
    <component
      :is="zeigtFormular ? ReisekostenFormular : 'div'"
      :key="aktuelle?.id ?? 'neu'"
      v-bind="zeigtFormular ? { formular, abrechnung: aktuelle, arten } : {}"
      @eingereicht="neu = false"
    >
      <SchrittKopf
        :class="{ 'mb-5': !zeigtFormular }"
        titel="Deine Reisekosten"
        :text="satz.kurz"
        zurueck="Zurück zum Start"
        @zurueck="zurueck"
      />
      <div
        class="flex flex-col gap-3 empty:hidden"
        :class="{ 'mb-5': !zeigtFormular }"
      >
        <Hinweis
          v-if="!formular.erlaubt"
          art="warnung"
        >
          Du bist für Reisekosten zu dieser Veranstaltung nicht mehr freigegeben. Bei Fragen hilft die Veranstaltungsleitung.
        </Hinweis>
        <Hinweis
          v-if="aktuelle?.stand === 'ZURUECKGEGEBEN'"
          art="warnung"
        >
          <strong class="block font-semibold">Bitte ändern und noch einmal einreichen</strong>
          <span class="whitespace-pre-line">{{ aktuelle.nachricht }}</span>
        </Hinweis>
        <section
          v-if="erledigte.length > 0 || offene.length > 1"
          class="rounded-xl border border-gray-200 px-4 py-1 dark:border-gray-700"
          aria-label="Deine Abrechnungen"
        >
          <ul class="mb-0">
            <li
              v-for="abrechnung in [...erledigte, ...(offene.length > 1 || neu ? offene : [])]"
              :key="abrechnung.id"
              class="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-gray-200 py-3 last:border-b-0 dark:border-gray-700"
            >
              <span class="min-w-0 grow basis-48">
                <span class="block font-medium">{{ streckenname(abrechnung) }}</span>
                <span class="block text-sm text-slate-600 dark:text-gray-400">
                  {{ abrechnung.art === 'BAHN' ? 'Bahn, Bus' : 'Auto'
                  }}{{ abrechnung.eingereichtAm ? `, eingereicht am ${formatDate(abrechnung.eingereichtAm)}` : '' }}
                </span>
                <span
                  v-if="abrechnung.stand === 'ABGELEHNT' && abrechnung.nachricht"
                  class="block whitespace-pre-line text-sm"
                  >{{ abrechnung.nachricht }}</span
                >
              </span>
              <span class="font-semibold">{{ formatCent(abrechnung.betrag) }}</span>
              <Badge v-bind="abrechnungStaende[abrechnung.stand]" />
              <Button
                v-if="istOffen(abrechnung) && abrechnung.id !== aktuelle?.id"
                color="outline"
                klein
                @click="oeffne(abrechnung.id)"
                >Weiter ausfüllen</Button
              >
            </li>
          </ul>
        </section>
        <Button
          v-if="formular.erlaubt && !neu && erledigte.length > 0 && !aktuelle && arten.length > 0"
          color="outline"
          class="flex items-center self-start"
          @click="oeffne(undefined)"
        >
          <PlusIcon class="size-5" />
          <span>Weitere Fahrten abrechnen</span>
        </Button>
        <div
          v-if="zeigtFormular"
          class="flex items-start gap-3.5 rounded-xl border border-primary-200 bg-primary-50 px-5 py-4 dark:border-primary-800 dark:bg-primary-950"
          :class="{ 'max-md:hidden': !formular.nachricht }"
        >
          <TruckIcon
            class="size-6 shrink-0 text-primary-700 dark:text-primary-400"
            aria-hidden="true"
          />
          <div class="min-w-0">
            <p class="mb-0 font-semibold max-md:hidden">{{ satz.titel }}</p>
            <p class="mb-0 text-slate-700 dark:text-gray-300 max-md:hidden">{{ satz.text }}</p>
            <p
              v-if="formular.nachricht"
              class="mb-0 whitespace-pre-line md:mt-2"
            >
              {{ formular.von ? `${formular.von}: ` : '' }}{{ formular.nachricht }}
            </p>
          </div>
        </div>
      </div>
    </component>
  </div>
</template>
