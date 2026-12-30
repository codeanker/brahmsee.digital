<script setup lang="ts">
import { laufAenderungNamen } from '@codeanker/api'
import { formatCent, formatDate } from '@codeanker/helpers'
import { computed } from 'vue'

import BetragFeld from '@/components/BasicInputs/BetragFeld.vue'
import Badge from '@/components/UIComponents/Badge.vue'
import MengenTabelle from '@/components/UIComponents/MengenTabelle.vue'
import { mehrzahl } from '@/helpers/mehrzahl'
import type { Lauf } from './useFinanzen'

type Position = Lauf['positionen'][number]

/** Alle Personen eines Laufs nach Gliederung. Beträge lassen sich nur im Entwurf ändern. */
const { positionen } = defineProps<{ positionen: Position[]; bearbeitbar: boolean }>()
const emit = defineEmits<{ aendern: [position: Position, betrag: number] }>()

const zusammen = ({ beitrag, storno, tshirt }: Position) => beitrag + storno + tshirt
const gruppen = computed(() => {
  const je = new Map<string, { name: string; positionen: Position[] }>()
  for (const position of positionen) {
    const gruppe = je.get(position.gliederungEdv) ?? { name: position.gliederungName, positionen: [] }
    gruppe.positionen.push(position)
    je.set(position.gliederungEdv, gruppe)
  }
  return Array.from(je, ([edv, gruppe]) => ({ edv, ...gruppe, betrag: gruppe.positionen.reduce((n, p) => n + zusammen(p), 0) }))
})
const plus = (cent: number) => formatCent(cent, { vorzeichen: true })
const farben = { ANMELDUNG: 'secondary', NACHMELDUNG: 'secondary', ABMELDUNG: 'danger', KORREKTUR: 'warning' } as const
const tage = (anzahl: number) =>
  anzahl >= 0 ? `${mehrzahl(anzahl, 'Tag', 'Tage')} vorher` : `${mehrzahl(-anzahl, 'Tag', 'Tage')} danach`
</script>

<template>
  <MengenTabelle label="Personen im Lauf">
    <thead>
      <tr>
        <th scope="col">Person</th>
        <th scope="col">Änderung</th>
        <th scope="col">Datum</th>
        <th scope="col">Regel</th>
        <th
          scope="col"
          class="w-28 !text-right"
        >
          Beitrag oder Storno
        </th>
        <th
          scope="col"
          class="w-28 !text-right"
        >
          Zu berechnen
        </th>
      </tr>
    </thead>
    <tbody
      v-for="gruppe in gruppen"
      :key="gruppe.edv"
    >
      <tr class="gruppe">
        <th
          scope="rowgroup"
          colspan="5"
        >
          {{ gruppe.name }}
        </th>
        <td class="whitespace-nowrap !text-right !text-base">{{ plus(gruppe.betrag) }}</td>
      </tr>
      <tr
        v-for="(position, i) in gruppe.positionen"
        :key="position.anmeldungId ?? position.person"
        class="[&>*]:!py-2"
        :class="{ hinterlegt: i % 2 === 1 }"
      >
        <th scope="row">
          <span class="font-medium">{{ position.person }}</span>
          <span
            v-if="position.begruendung"
            class="block text-sm text-slate-600 dark:text-gray-400"
            >{{ position.begruendung }}</span
          >
        </th>
        <td>
          <Badge
            :color="farben[position.art]"
            :text="laufAenderungNamen[position.art]"
          />
        </td>
        <td class="whitespace-nowrap">
          {{ formatDate(position.datum) }}
          <span
            v-if="position.aenderbar && position.aenderbar.tage !== null"
            class="block text-sm text-slate-600 dark:text-gray-400"
            >{{ tage(position.aenderbar.tage) }}</span
          >
        </td>
        <td>
          {{ position.regel }}{{ position.abweichend && position.aenderbar ? `, ${formatCent(position.aenderbar.nachRegel)}` : '' }}
          <span
            v-if="position.abweichend"
            class="block text-sm text-slate-600 dark:text-gray-400"
            >{{ position.aenderbar ? `geändert auf ${formatCent(position.aenderbar.betrag)}` : 'von Hand geändert' }}</span
          >
        </td>
        <td class="whitespace-nowrap !text-right">
          <BetragFeld
            v-if="position.aenderbar && bearbeitbar"
            :model-value="position.aenderbar.betrag"
            :label="`Betrag für ${position.person}`"
            :abweichend="position.abweichend"
            breite="!w-[84px]"
            @update:model-value="(betrag) => emit('aendern', position, betrag)"
          />
          <template v-else>{{ formatCent(position.aenderbar?.betrag ?? position.beitrag + position.storno) }}</template>
        </td>
        <td class="whitespace-nowrap !text-right">
          {{ plus(zusammen(position)) }}
          <span
            v-if="position.tshirt !== 0"
            class="block text-sm text-slate-600 dark:text-gray-400"
            >davon T-Shirt {{ plus(position.tshirt) }}</span
          >
        </td>
      </tr>
    </tbody>
    <tfoot>
      <tr class="summe hinterlegt">
        <th scope="row">Zusammen</th>
        <td colspan="4">{{ mehrzahl(positionen.length, 'Person', 'Personen') }}</td>
        <td class="whitespace-nowrap !text-right">{{ plus(positionen.reduce((n, p) => n + zusammen(p), 0)) }}</td>
      </tr>
    </tfoot>
  </MengenTabelle>
</template>
