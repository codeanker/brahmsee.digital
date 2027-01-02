<script lang="ts">
export type Aufgabe = {
  icon: FunctionalComponent
  title: string
  text: string
  action: string
  to?: RouteLocationRaw
  onClick?: () => void
}
</script>

<script setup lang="ts">
import type { FunctionalComponent } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'

defineProps<{
  aufgaben: Aufgabe[]
  /** Eine Aufgabe ohne eigene Seite wird gerade ausgeführt */
  laeuft?: boolean
}>()
</script>

<template>
  <Card title="Zu erledigen">
    <ul v-if="aufgaben.length > 0">
      <li
        v-for="aufgabe in aufgaben"
        :key="aufgabe.title"
        class="flex items-center gap-3.5 border-t border-gray-200 py-3 last:pb-0 dark:border-gray-700"
      >
        <component
          :is="aufgabe.icon"
          class="size-5 shrink-0 text-primary-700 dark:text-primary-400"
          aria-hidden="true"
        />
        <div class="min-w-0 grow">
          <p class="mb-0 font-semibold">{{ aufgabe.title }}</p>
          <p class="mb-0 text-gray-600 dark:text-gray-400">{{ aufgabe.text }}</p>
        </div>
        <Button
          color="outline"
          class="shrink-0"
          :to="aufgabe.to"
          :disabled="!aufgabe.to && laeuft"
          @click="aufgabe.onClick?.()"
          >{{ aufgabe.action }}</Button
        >
      </li>
    </ul>
    <p
      v-else
      class="mb-0 text-gray-600 dark:text-gray-400"
    >
      Alles erledigt.
    </p>
  </Card>
</template>
