<script setup lang="ts">
/**
 * Rahmen für breite Tabellen mit Zahlen. Passt sie nicht, bleibt die erste Spalte beim Wischen stehen. Zellen mit
 * `nur-breit` fehlen auf dem Smartphone, `nur-schmal` steht nur dort. Der Ausdruck zeigt immer die breite Fassung.
 */
defineProps<{ label: string }>()
</script>

<template>
  <div
    class="mengentabelle overflow-x-auto"
    tabindex="0"
    role="region"
    :aria-label="label"
  >
    <table class="w-full tabular-nums">
      <slot />
    </table>
  </div>
</template>

<style scoped>
.mengentabelle :deep(:is(th, td)) {
  @apply px-2.5 py-2.5 text-left align-middle font-normal;
}
.mengentabelle :deep(thead th) {
  @apply border-b-2 border-slate-300 py-3 align-bottom font-semibold leading-snug dark:border-gray-700;
}
.mengentabelle :deep(.gruppe > *) {
  @apply pb-2 pt-5 font-semibold;
  font-size: 16px;
}
.mengentabelle :deep(.summe > *) {
  @apply border-t border-slate-300 font-semibold dark:border-gray-700;
}
.mengentabelle :deep(.hinterlegt > *) {
  @apply bg-slate-50 dark:bg-slate-800;
}
.mengentabelle :deep(.nur-schmal) {
  display: none !important;
}
@media screen and (max-width: 767px) {
  .mengentabelle :deep(.nur-schmal) {
    display: revert !important;
  }
  .mengentabelle :deep(.nur-breit) {
    display: none !important;
  }
}
/* Knapp ab 1280px steht die rechte Spalte schon daneben, dort rücken die Spalten zusammen */
@media screen and (min-width: 1280px) and (max-width: 1439px) {
  .mengentabelle :deep(:is(th, td)) {
    @apply px-1.5;
  }
}
@media (max-width: 767px) {
  .mengentabelle :deep(:is(th, td)) {
    @apply px-1.5;
  }
  .mengentabelle :deep(tr > :first-child) {
    @apply sticky left-0 max-w-44 bg-white dark:bg-gray-950;
  }
  .mengentabelle :deep(.hinterlegt > :first-child) {
    @apply bg-slate-50 dark:bg-slate-800;
  }
}
</style>
