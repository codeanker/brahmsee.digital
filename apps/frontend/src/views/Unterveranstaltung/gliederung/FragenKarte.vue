<script setup lang="ts">
import { PencilSquareIcon, PlusIcon } from '@heroicons/vue/24/outline'
import { useTemplateRef } from 'vue'

import type { Feld } from '@/components/CustomFields/feldForm'
import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import { useAusschreibungFelder } from '@/composables/useAusschreibungFelder'
import { CustomFieldTypeMapping } from '@codeanker/api'
import EigeneFelderDialoge from '../EigeneFelderDialoge.vue'

const { felder, eigeneFelder, feste } = useAusschreibungFelder()
const dialoge = useTemplateRef('dialoge')

const eigenes = (feld: Feld) => feld.unterveranstaltungId !== null
const text = (feld: Feld) =>
  eigenes(feld) && feld.options.length > 0 ? feld.options.join(' oder ') : CustomFieldTypeMapping[feld.type].human
</script>

<template>
  <Card title="Fragen im Formular">
    <ul class="mb-3.5">
      <li
        v-for="{ name, typ } in feste"
        :key="name"
        class="flex items-center justify-between gap-1.5 border-t border-gray-200 py-2.5 dark:border-gray-700"
      >
        <span class="min-w-0">
          <b class="block hyphens-auto break-words font-semibold">{{ name }}</b>
          <span class="text-sm text-slate-600 dark:text-gray-400">{{ typ }}</span>
        </span>
        <Badge
          class="shrink-0"
          text="Landesverband"
        />
      </li>
      <li
        v-for="feld in felder"
        :key="feld.id"
        class="flex items-center justify-between gap-1.5 border-t border-gray-200 py-2.5 dark:border-gray-700"
      >
        <span class="min-w-0">
          <b class="block hyphens-auto break-words font-semibold">{{ feld.name }}</b>
          <span class="text-sm text-slate-600 dark:text-gray-400">{{ text(feld) }}</span>
        </span>
        <button
          v-if="eigenes(feld)"
          type="button"
          class="shrink-0 rounded-lg p-2 hover:bg-gray-100 dark:hover:bg-gray-700"
          :aria-label="`${feld.name} bearbeiten`"
          title="Bearbeiten"
          @click="dialoge?.oeffnen(feld.id)"
        >
          <PencilSquareIcon class="size-5" />
        </button>
        <Badge
          v-else
          class="shrink-0"
          text="Landesverband"
        />
      </li>
    </ul>
    <div class="flex flex-wrap gap-2">
      <Button
        color="outline"
        class="flex items-center"
        @click="dialoge?.oeffnen()"
      >
        <PlusIcon class="size-5" />
        <span>Eigene Frage hinzufügen</span>
      </Button>
      <Button
        v-if="eigeneFelder.length > 1"
        color="outline"
        @click="dialoge?.sortieren()"
        >Reihenfolge ändern</Button
      >
    </div>
    <EigeneFelderDialoge ref="dialoge" />
  </Card>
</template>
