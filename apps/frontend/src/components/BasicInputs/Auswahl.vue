<script setup lang="ts">
import { CheckIcon, ChevronDownIcon } from '@heroicons/vue/24/outline'
import {
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectPortal,
  SelectRoot,
  SelectTrigger,
  SelectViewport,
} from 'reka-ui'

/** Kleine Auswahl in einer Tabellenzeile. Die Liste liegt über der Seite und wird von der Tabelle nicht abgeschnitten. */
const { wert = '' } = defineProps<{
  wert?: string
  /** Beschreibt die Auswahl für Screenreader */
  label: string
  optionen: { wert: string; text: string; gesperrt?: boolean }[]
  platzhalter?: string
  /** Text für einen Stand, den keine der Möglichkeiten trifft, z.B. mehrere zugleich */
  text?: string
  /** Hebt hervor, dass hier noch etwas fehlt */
  offen?: boolean
  disabled?: boolean
}>()
defineEmits<{ waehlen: [wert: string] }>()
</script>

<template>
  <SelectRoot
    :model-value="wert"
    :disabled="disabled"
    @update:model-value="(neu) => $emit('waehlen', String(neu))"
  >
    <SelectTrigger
      :aria-label="label"
      class="flex h-8 w-full min-w-0 items-center justify-between gap-2 rounded-md border bg-white px-2.5 text-left focus:outline-none focus-visible:border-primary-700 focus-visible:ring-1 focus-visible:ring-primary-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-transparent"
      :class="offen ? 'border-yellow-600 text-orange-800 dark:text-yellow-300' : 'border-gray-300 dark:border-gray-600'"
    >
      <span
        class="truncate"
        :class="{ 'text-gray-600 dark:text-gray-400': !offen && !text && !wert }"
        >{{ text || optionen.find((option) => option.wert === wert)?.text || platzhalter || 'auswählen' }}</span
      >
      <ChevronDownIcon
        class="size-4 shrink-0 text-gray-600 dark:text-gray-400"
        aria-hidden="true"
      />
    </SelectTrigger>
    <SelectPortal>
      <SelectContent
        position="popper"
        :side-offset="4"
        class="z-popover max-h-[min(320px,var(--reka-select-content-available-height))] min-w-[var(--reka-select-trigger-width)] overflow-hidden rounded-lg border border-gray-200 bg-white text-primary-950 shadow-lg dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
      >
        <SelectViewport class="p-1">
          <SelectItem
            v-for="option in optionen"
            :key="option.wert"
            :value="option.wert"
            :disabled="option.gesperrt"
            class="flex cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2 outline-none data-[disabled]:cursor-not-allowed data-[highlighted]:bg-primary-50 data-[disabled]:opacity-50 dark:data-[highlighted]:bg-gray-800"
          >
            <SelectItemText>{{ option.text }}</SelectItemText>
            <SelectItemIndicator><CheckIcon class="size-4" /></SelectItemIndicator>
          </SelectItem>
        </SelectViewport>
      </SelectContent>
    </SelectPortal>
  </SelectRoot>
</template>
