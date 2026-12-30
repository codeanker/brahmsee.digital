<script setup lang="ts">
/** Übernachtungen einer Person als Balken über die Nächte. Die Enden lassen sich ziehen, ein Klick öffnet die Person. */
defineProps<{
  text: string
  /** Beschreibt den Balken für Screenreader */
  label: string
  bearbeitbar: boolean
  /** Für diese Person ist kein Bett frei */
  fehlt?: boolean
}>()
defineEmits<{ greifen: [kante: 'anfang' | 'ende', event: PointerEvent] }>()
</script>

<template>
  <component
    :is="bearbeitbar ? 'button' : 'div'"
    :type="bearbeitbar ? 'button' : undefined"
    :aria-label="bearbeitbar ? `${label}, ändern` : undefined"
    class="flex w-full items-center justify-between gap-1.5 overflow-hidden whitespace-nowrap rounded-[7px] px-2 font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-700"
    :class="
      fehlt
        ? 'bg-red-200 text-red-800 dark:bg-red-900 dark:text-red-100'
        : 'bg-primary-200 text-primary-900 dark:bg-primary-800 dark:text-primary-50'
    "
  >
    <span
      v-for="ende in ['anfang', 'ende'] as const"
      :key="ende"
      aria-hidden="true"
      class="-mx-2 flex h-full shrink-0 touch-none items-center px-2"
      :class="[ende === 'ende' && 'order-last', bearbeitbar && 'cursor-ew-resize']"
      @mousedown.prevent
      @pointerdown="bearbeitbar && $emit('greifen', ende, $event)"
    >
      <span
        class="h-3.5 w-[3px] rounded-sm"
        :class="fehlt ? 'bg-red-700 dark:bg-red-300' : 'bg-primary-600 dark:bg-primary-300'"
      />
    </span>
    <span class="grow truncate text-center">{{ text }}</span>
  </component>
</template>
