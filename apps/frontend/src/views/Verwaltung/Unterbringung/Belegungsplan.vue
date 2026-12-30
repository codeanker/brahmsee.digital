<script setup lang="ts">
import { computed } from 'vue'

import DruckSeite from '@/components/UIComponents/DruckSeite.vue'
import { formatZeitraum } from '@/helpers/formatZeitraum'
import { belegt, personen, summen, zahlenText, type Plan } from './rechnen'

/** Belegungsplan auf Papier, alle Unterkünfte mit ihren Räumen */
const { plan, veranstaltung } = defineProps<{
  plan: Plan
  veranstaltung: { name: string; beginn: Date; ende: Date }
}>()
const namen = computed(() => new Map(plan.gruppen.map(({ id, name }) => [id, name])))
</script>

<template>
  <DruckSeite
    titel="Belegungsplan"
    :untertitel="`${veranstaltung.name}, ${formatZeitraum(veranstaltung.beginn, veranstaltung.ende)}`"
  >
    <section
      v-for="unterkunft in plan.unterkuenfte"
      :key="unterkunft.id"
      class="mb-6"
    >
      <h2 class="mb-1.5 flex break-after-avoid justify-between text-[13pt] font-semibold">
        {{ unterkunft.name }}
        <span class="text-[10pt] font-normal">{{ summen(unterkunft).belegt }} von {{ summen(unterkunft).plaetze }} belegt</span>
      </h2>
      <table class="w-full [&_td]:py-1 [&_td]:pr-3 [&_th]:py-1 [&_th]:pr-3">
        <thead>
          <tr class="border-b border-black text-left">
            <th class="w-[18%]">Raum</th>
            <th class="w-[14%]">Belegt</th>
            <th>Belegt von</th>
            <th class="w-[24%]">Bemerkung</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="raum in unterkunft.raeume"
            :key="raum.id"
            class="break-inside-avoid border-b border-slate-300 align-top"
          >
            <td class="font-semibold">{{ raum.name }}</td>
            <td>{{ belegt(raum) }} von {{ raum.plaetze }}</td>
            <td>
              <template v-if="raum.reserviertFuer">Reserviert: {{ raum.reserviertFuer }}</template>
              <span
                v-for="belegung in raum.belegungen.filter((b) => personen(b) > 0)"
                :key="belegung.unterveranstaltungId"
                class="block"
                >{{ namen.get(belegung.unterveranstaltungId) }}: {{ zahlenText(belegung) }}</span
              >
            </td>
            <td>{{ raum.bemerkung }}</td>
          </tr>
        </tbody>
      </table>
    </section>
  </DruckSeite>
</template>
