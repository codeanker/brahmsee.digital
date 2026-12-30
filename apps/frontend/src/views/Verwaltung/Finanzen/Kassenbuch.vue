<script setup lang="ts">
import type { rechneKassenbuch } from '@codeanker/api'
import { formatCent, formatDate } from '@codeanker/helpers'

import MengenTabelle from '@/components/UIComponents/MengenTabelle.vue'
import { genau, type Kasse } from './useFinanzen'

/** Dieselbe Tabelle auf dem Bildschirm und auf dem Papier */
defineProps<{ kasse: Kasse; buch: ReturnType<typeof rechneKassenbuch<Kasse['zeilen'][number]>> }>()
</script>

<template>
  <MengenTabelle label="Kassenbuch">
    <thead>
      <tr>
        <th
          scope="col"
          class="w-12"
        >
          Nr.
        </th>
        <th
          scope="col"
          class="w-28"
        >
          Datum
        </th>
        <th scope="col">Betreff</th>
        <th scope="col">Posten</th>
        <th
          v-for="name in ['Einnahme', 'Ausgabe', 'Bestand']"
          :key="name"
          scope="col"
          class="!text-right"
        >
          {{ name }}
        </th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td />
        <td>{{ kasse.anfangAm ? formatDate(kasse.anfangAm) : '' }}</td>
        <td
          colspan="4"
          class="!font-medium"
        >
          Anfangsbestand
        </td>
        <td class="whitespace-nowrap !text-right !font-medium">{{ formatCent(kasse.anfang) }}</td>
      </tr>
      <tr
        v-for="(zeile, i) in buch.zeilen"
        :key="zeile.id"
        :class="{ hinterlegt: i % 2 === 0 }"
      >
        <td>{{ zeile.kassennummer }}</td>
        <td>{{ formatDate(zeile.datum) }}</td>
        <td class="min-w-40">{{ zeile.betreff }}</td>
        <td>{{ zeile.posten?.name }}</td>
        <td class="whitespace-nowrap !text-right">{{ genau(zeile.richtung === 'EINNAHME' ? zeile.betrag : 0) }}</td>
        <td class="whitespace-nowrap !text-right">{{ genau(zeile.richtung === 'AUSGABE' ? zeile.betrag : 0) }}</td>
        <td class="whitespace-nowrap !text-right !font-medium">{{ formatCent(zeile.bestand) }}</td>
      </tr>
    </tbody>
    <tfoot>
      <tr class="summe hinterlegt">
        <td />
        <td />
        <th
          scope="row"
          colspan="2"
        >
          Zusammen
        </th>
        <td class="whitespace-nowrap !text-right">{{ genau(buch.einnahmen) }}</td>
        <td class="whitespace-nowrap !text-right">{{ genau(buch.ausgaben) }}</td>
        <td class="whitespace-nowrap !text-right">{{ formatCent(buch.bestand) }}</td>
      </tr>
    </tfoot>
  </MengenTabelle>
</template>
