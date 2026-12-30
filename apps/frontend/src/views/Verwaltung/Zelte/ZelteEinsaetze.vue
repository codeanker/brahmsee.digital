<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'

import { apiClient } from '@/api'
import Hinweis from '@/components/UIComponents/Hinweis.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import { formatZeitraum } from '@/helpers/formatZeitraum'
import type { RouterOutput } from '@codeanker/api'
import { aufzaehlung } from '../Unterbringung/rechnen'

type Engpass = RouterOutput['zelt']['einsaetze']['engpaesse'][number]

const { data } = useQuery({
  queryKey: ['zelt', 'einsaetze'],
  queryFn: () => apiClient.zelt.einsaetze.query(),
  meta: { seite: true },
})

function fehlt({ fehlend }: Engpass) {
  const zahl = (anzahl: number) => (anzahl === 1 ? 'ein' : String(anzahl))
  const verb = fehlend.length === 1 && fehlend[0]!.anzahl === 1 ? 'fehlt' : 'fehlen'
  return `Zusammen ${verb} ${aufzaehlung(fehlend.map(({ typ, anzahl }) => `${zahl(anzahl)} ${typ}`))}.`
}
</script>

<template>
  <Loading v-if="!data" />
  <p v-else-if="data.einsaetze.length === 0">Für keine laufende oder künftige Veranstaltung sind Zelte eingeplant.</p>
  <div v-else>
    <Hinweis
      v-for="engpass in data.engpaesse"
      :key="engpass.veranstaltungen.join()"
      art="warnung"
      class="mb-3"
    >
      <b class="font-semibold"
        >{{ aufzaehlung(engpass.veranstaltungen) }} überschneiden sich vom
        {{ formatZeitraum(engpass.beginn, engpass.ende) }}.</b
      >
      {{ fehlt(engpass) }}
    </Hinweis>

    <div class="overflow-x-auto max-md:hidden">
      <table class="mt-3 w-full tabular-nums [&_td]:p-2.5 [&_th]:p-2.5">
        <thead>
          <tr class="border-b-2 border-slate-300 text-right dark:border-gray-700 [&>th]:py-3.5 [&>th]:font-semibold">
            <th
              scope="col"
              class="text-left"
            >
              Veranstaltung
            </th>
            <th
              v-for="{ id, name } in data.typen"
              :key="id"
              scope="col"
            >
              {{ name }}
            </th>
            <th scope="col">Zelte</th>
            <th scope="col">Plätze</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="einsatz in data.einsaetze"
            :key="einsatz.id"
            class="text-right even:bg-slate-50 dark:even:bg-slate-800"
          >
            <th
              scope="row"
              class="text-left font-semibold"
            >
              {{ einsatz.name }}
              <span class="block text-sm font-normal text-slate-600 dark:text-gray-400">{{
                formatZeitraum(einsatz.beginn, einsatz.ende)
              }}</span>
            </th>
            <td
              v-for="{ id } in data.typen"
              :key="id"
            >
              <template
                v-for="{ gebraucht, verfuegbar } in [einsatz.zelte[id]!]"
                :key="gebraucht"
              >
                <span
                  v-if="gebraucht === 0"
                  class="text-slate-600 dark:text-gray-400"
                  >–</span
                >
                <span
                  v-else
                  class="font-semibold"
                  :class="{ 'text-red-700 dark:text-red-400': gebraucht > verfuegbar }"
                  >{{ gebraucht }} von {{ verfuegbar }}
                  <span
                    v-if="gebraucht > verfuegbar"
                    class="block text-sm font-normal"
                    >{{ gebraucht - verfuegbar }} zu viel</span
                  ></span
                >
              </template>
            </td>
            <td>{{ einsatz.anzahl }}</td>
            <td>{{ einsatz.plaetze }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <ul class="md:hidden">
      <li
        v-for="einsatz in data.einsaetze"
        :key="einsatz.id"
        class="border-b border-gray-200 py-4 dark:border-gray-700"
      >
        <b class="block text-base font-semibold">{{ einsatz.name }}</b>
        <p class="mb-2 text-slate-600 dark:text-gray-400">
          {{ formatZeitraum(einsatz.beginn, einsatz.ende) }}, {{ einsatz.anzahl }} Zelte, {{ einsatz.plaetze }} Plätze
        </p>
        <dl class="mb-0">
          <template
            v-for="{ id, name } in data.typen"
            :key="id"
          >
            <div
              v-for="{ gebraucht, verfuegbar } in [einsatz.zelte[id]!].filter((zelte) => zelte.gebraucht > 0)"
              :key="gebraucht"
              class="flex justify-between gap-3 py-0.5"
              :class="{ 'text-red-700 dark:text-red-400': gebraucht > verfuegbar }"
            >
              <dt>{{ name }}</dt>
              <dd class="mb-0 font-semibold">
                {{ gebraucht }} von {{ verfuegbar
                }}{{ gebraucht > verfuegbar ? `, ${gebraucht - verfuegbar} zu viel` : '' }}
              </dd>
            </div>
          </template>
        </dl>
      </li>
    </ul>

    <p class="mb-0 mt-6 text-slate-600 dark:text-gray-400">
      „von“ zeigt, wie viele einsatzbereite Zelte im selben Zeitraum noch verfügbar sind.
    </p>
  </div>
</template>
