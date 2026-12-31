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
          class="nur-breit w-12"
        >
          Nr.
        </th>
        <th
          scope="col"
          class="nur-breit w-28"
        >
          Datum
        </th>
        <th scope="col">Betreff</th>
        <th scope="col" class="nur-breit">Posten</th>
        <th
          v-for="name in ['Einnahme', 'Ausgabe']"
          :key="name"
          scope="col"
          class="nur-breit !text-right"
        >
          {{ name }}
        </th>
        <th scope="col" class="nur-schmal !text-right">Betrag</th>
        <th scope="col" class="!text-right">Bestand</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td class="nur-breit" />
        <td class="nur-breit">{{ kasse.anfangAm ? formatDate(kasse.anfangAm) : '' }}</td>
        <td class="!font-medium">Anfangsbestand</td>
        <td
          colspan="3"
          class="nur-breit"
        />
        <td class="nur-schmal" />
        <td class="whitespace-nowrap !text-right !font-medium">{{ formatCent(kasse.anfang) }}</td>
      </tr>
      <tr
        v-for="(zeile, i) in buch.zeilen"
        :key="zeile.id"
        :class="{ hinterlegt: i % 2 === 0 }"
      >
        <td class="nur-breit">{{ zeile.kassennummer }}</td>
        <td class="nur-breit">{{ formatDate(zeile.datum) }}</td>
        <td class="md:min-w-40">
          {{ zeile.betreff }}
          <span class="nur-schmal"><span class="block text-sm text-slate-600 dark:text-gray-400">{{ formatDate(zeile.datum) }}</span></span>
        </td>
        <td class="nur-breit">{{ zeile.posten?.name }}</td>
        <td class="nur-breit whitespace-nowrap !text-right">{{ genau(zeile.richtung === 'EINNAHME' ? zeile.betrag : 0) }}</td>
        <td class="nur-breit whitespace-nowrap !text-right">{{ genau(zeile.richtung === 'AUSGABE' ? zeile.betrag : 0) }}</td>
        <td class="nur-schmal whitespace-nowrap !text-right">{{ formatCent(zeile.richtung === 'AUSGABE' ? -zeile.betrag : zeile.betrag, { vorzeichen: true }) }}</td>
        <td class="whitespace-nowrap !text-right !font-medium">{{ formatCent(zeile.bestand) }}</td>
      </tr>
    </tbody>
    <tfoot>
      <tr class="summe hinterlegt">
        <td
          colspan="2"
          class="nur-breit"
        />
        <th scope="row">Zusammen</th>
        <td class="nur-breit" />
        <td class="nur-breit whitespace-nowrap !text-right">{{ genau(buch.einnahmen) }}</td>
        <td class="nur-breit whitespace-nowrap !text-right">{{ genau(buch.ausgaben) }}</td>
        <td class="nur-schmal whitespace-nowrap !text-right">{{ formatCent(buch.einnahmen - buch.ausgaben, { vorzeichen: true }) }}</td>
        <td class="whitespace-nowrap !text-right">{{ formatCent(buch.bestand) }}</td>
      </tr>
    </tfoot>
  </MengenTabelle>
</template>
