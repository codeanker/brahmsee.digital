<script setup lang="ts">
import { computed, ref } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

import Badge from '@/components/UIComponents/Badge.vue'
import Card from '@/components/UIComponents/Card.vue'
import UserLogo from '@/components/UIComponents/UserLogo.vue'

/** Wer etwas nicht verträgt. Die Angaben zur Gesundheit bekommt nur, wer sie ansehen darf. */
const { personen } = defineProps<{
  titel: string
  beschreibung?: string
  sichtbar: boolean
  personen: { id: string; name: string; text: string; angaben: string[]; ziel?: RouteLocationRaw }[]
}>()

const wenige = 5
const alle = ref(false)
const gezeigt = computed(() => (alle.value ? personen : personen.slice(0, wenige)))
</script>

<template>
  <Card
    :title="titel"
    :description="beschreibung"
  >
    <template #aside>
      <button
        v-if="personen.length > wenige"
        type="button"
        class="whitespace-nowrap font-medium text-primary-700 underline dark:text-primary-400"
        @click="alle = !alle"
      >
        {{ alle ? 'Weniger anzeigen' : `Alle ${personen.length} anzeigen` }}
      </button>
    </template>
    <p
      v-if="!sichtbar"
      class="mb-0"
    >
      Mit deiner Rolle siehst du die Mengen, aber keine Namen.
    </p>
    <p
      v-else-if="personen.length === 0"
      class="mb-0"
    >
      Niemand hat eine Unverträglichkeit angegeben.
    </p>
    <ul v-else>
      <li
        v-for="{ id, name, text, angaben, ziel } in gezeigt"
        :key="id"
        class="flex items-center gap-3 border-t border-gray-200 py-2.5 last:pb-0 dark:border-gray-700"
      >
        <UserLogo
          :name="name"
          css-classes="size-8 shrink-0"
        />
        <div class="min-w-0 grow">
          <component
            :is="ziel ? 'RouterLink' : 'b'"
            :to="ziel"
            class="block font-semibold"
            :class="{ 'hover:underline': ziel }"
            >{{ name }}</component
          >
          <span class="text-sm text-slate-600 dark:text-gray-400">{{ text }}</span>
        </div>
        <span class="flex flex-wrap justify-end gap-1">
          <Badge
            v-for="angabe in angaben"
            :key="angabe"
            color="warning"
            :text="angabe"
          />
        </span>
      </li>
    </ul>
  </Card>
</template>
