<script setup lang="ts">
import ComponentPreview from './ComponentPreview.vue'

const farben = [
  { klasse: 'bg-primary-700', name: 'primary-700', text: 'Hauptknopf, Links, aktiver Reiter' },
  { klasse: 'bg-primary-200', name: 'primary-200', text: 'Zweiter Knopf, Rahmen bei „gut“' },
  { klasse: 'bg-primary-50', name: 'primary-50', text: 'Gewählte Zeile, Hinweis „gut“' },
  { klasse: 'bg-primary-950', name: 'primary-950', text: 'Text und Überschriften' },
  { klasse: 'bg-gray-600', name: 'gray-600', text: 'Nebentext, dunkel gray-400' },
  { klasse: 'bg-gray-200', name: 'gray-200', text: 'Rahmen und Trennlinien' },
  { klasse: 'bg-gray-100', name: 'gray-100', text: 'Eingabefelder' },
  { klasse: 'bg-gray-50', name: 'gray-50', text: 'Jede zweite Tabellenzeile' },
  { klasse: 'bg-red-700', name: 'red-700', text: 'Löschen, Fehler' },
  { klasse: 'bg-yellow-800', name: 'yellow-800', text: 'Offen, Warnung' },
]
const schriften = [
  { klasse: 'text-2xl font-bold', text: 'Seitentitel' },
  { klasse: 'text-xl font-bold', text: 'Titel in Modal und Drawer' },
  { klasse: 'text-lg font-semibold', text: 'Titel einer Karte' },
  { klasse: 'text-base', text: 'Text, Felder, Knöpfe, Tabellen' },
  { klasse: 'text-sm', text: 'Hinweis unter dem Feld, Badge' },
  { klasse: 'text-xs', text: 'Zweite Zeile in einer Tabellenzelle' },
]
const abstaende = [
  { klasse: 'w-1.5', name: 'gap-1.5', text: 'Beschriftung zu Feld' },
  { klasse: 'w-2', name: 'gap-2', text: 'Knopf zu Knopf' },
  { klasse: 'w-3.5', name: 'gap-3.5', text: 'Feld neben Feld' },
  { klasse: 'w-4', name: 'gap-4', text: 'Feld unter Feld' },
  { klasse: 'w-5', name: 'gap-5, p-5', text: 'Karte zu Karte, Innenabstand der Karte' },
  { klasse: 'w-7', name: 'px-7', text: 'Innenabstand in Modal und Drawer' },
]
const ecken = [
  { klasse: 'rounded-md', text: 'Badge, Feld in Tabelle' },
  { klasse: 'rounded-lg', text: 'Knopf, Feld' },
  { klasse: 'rounded-xl', text: 'Karte, Hinweis' },
  { klasse: 'rounded-3xl', text: 'Modal, Drawer' },
]
</script>

<template>
  <ComponentPreview
    name="Farben"
    description="gray ist in der Konfiguration auf slate gelegt, im Code steht immer gray."
  >
    <ul class="grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
      <li
        v-for="{ klasse, name, text } in farben"
        :key="name"
        class="flex items-center gap-3"
      >
        <span
          class="size-10 shrink-0 rounded-lg border border-gray-200 dark:border-gray-700"
          :class="klasse"
          aria-hidden="true"
        />
        <span>
          <span class="block font-medium">{{ name }}</span>
          <span class="block text-sm text-gray-600 dark:text-gray-400">{{ text }}</span>
        </span>
      </li>
    </ul>
  </ComponentPreview>
  <ComponentPreview
    name="Schrift"
    description="Inter, Zahlen in Tabellen mit tabular-nums. Andere Größen gibt es nicht."
  >
    <ul class="flex w-full flex-col gap-3">
      <li
        v-for="{ klasse, text } in schriften"
        :key="klasse"
        class="flex flex-wrap items-baseline justify-between gap-x-4"
      >
        <span :class="klasse">{{ text }}</span>
        <code class="text-sm text-gray-600 dark:text-gray-400">{{ klasse }}</code>
      </li>
    </ul>
  </ComponentPreview>
  <ComponentPreview
    name="Abstände"
    description="Immer Schritte aus Tailwind, keine freien Werte."
  >
    <ul class="flex w-full flex-col gap-3">
      <li
        v-for="{ klasse, name, text } in abstaende"
        :key="name"
        class="flex items-center gap-3"
      >
        <span class="flex w-7 shrink-0">
          <span
            class="h-5 bg-primary-700"
            :class="klasse"
            aria-hidden="true"
          />
        </span>
        <span class="w-24 shrink-0 font-medium">{{ name }}</span>
        <span class="text-gray-600 dark:text-gray-400">{{ text }}</span>
      </li>
    </ul>
  </ComponentPreview>
  <ComponentPreview
    name="Ecken und Spalten"
    description="Tabellen haben keine runden Ecken. Schatten nur bei Fenstern und Menüs."
    props="xl:grid-cols-detail: rechts 360 px, ab 1536 px 2 zu 1, mindestens 400 px"
  >
    <ul class="grid w-full grid-cols-2 gap-3 sm:grid-cols-4">
      <li
        v-for="{ klasse, text } in ecken"
        :key="klasse"
      >
        <span
          class="mb-2 block h-14 border border-gray-300 bg-gray-50 dark:border-gray-600 dark:bg-gray-800"
          :class="klasse"
          aria-hidden="true"
        />
        <span class="block font-medium">{{ klasse }}</span>
        <span class="block text-sm text-gray-600 dark:text-gray-400">{{ text }}</span>
      </li>
    </ul>
  </ComponentPreview>
</template>
