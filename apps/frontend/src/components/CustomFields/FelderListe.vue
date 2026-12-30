<script setup lang="ts">
import { Bars2Icon, EllipsisHorizontalIcon } from '@heroicons/vue/24/outline'
import { ref, watch } from 'vue'

import ActionMenu from '@/components/UIComponents/ActionMenu.vue'
import Badge from '@/components/UIComponents/Badge.vue'
import { useSortable } from '@/composables/useSortable'
import { getCustomFieldIcon } from '@/helpers/getCustomFieldIcon'
import { CustomFieldTypeMapping } from '@codeanker/api'
import type { Feld } from './feldForm'

const props = defineProps<{
  felder: Feld[]
  /** Dieses Feld ist gerade geöffnet */
  aktivId?: string
}>()

const emit = defineEmits<{
  open: [feld: Feld]
  remove: [feld: Feld]
  order: [ids: string[]]
}>()

const liste = ref<Feld[]>([])
watch(
  () => props.felder,
  (felder) => (liste.value = [...felder]),
  { immediate: true }
)

const { grabbed, grip, row, moveAndSave } = useSortable(liste, () =>
  emit(
    'order',
    liste.value.map(({ id }) => id)
  )
)

const aktionen = (feld: Feld, index: number) => [
  ...(index > 0 ? [{ name: 'Nach oben', onSelect: () => moveAndSave(index, index - 1) }] : []),
  ...(index < liste.value.length - 1 ? [{ name: 'Nach unten', onSelect: () => moveAndSave(index, index + 1) }] : []),
  { name: 'Löschen', danger: true, onSelect: () => emit('remove', feld) },
]
</script>

<template>
  <ul class="flex flex-col gap-2.5">
    <li
      v-for="(feld, index) in liste"
      :key="feld.id"
      v-bind="row(index)"
      class="flex items-center gap-2 rounded-xl border px-3.5 py-3 sm:gap-3.5"
      :class="[
        feld.id === aktivId
          ? 'border-primary-700 bg-primary-50 dark:bg-primary-950'
          : 'border-gray-200 bg-white dark:border-gray-700 dark:bg-transparent',
        { 'opacity-60': grabbed === index },
      ]"
    >
      <button
        type="button"
        class="cursor-grab rounded p-1 text-slate-600 dark:text-gray-400"
        :aria-label="`${feld.name} verschieben, Platz ${index + 1} von ${liste.length}`"
        title="Ziehen oder mit den Pfeiltasten verschieben"
        v-bind="grip(index)"
      >
        <Bars2Icon class="size-5" />
      </button>
      <button
        type="button"
        class="flex min-w-0 grow items-center gap-3.5 text-left"
        :aria-pressed="feld.id === aktivId"
        @click="emit('open', feld)"
      >
        <img
          :src="getCustomFieldIcon(feld.type)"
          alt=""
          class="size-5 shrink-0 dark:invert"
        />
        <span class="flex min-w-0 grow flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
          <span class="min-w-0">
          <span class="block break-words font-semibold">{{ feld.name }}</span>
          <span class="block text-slate-600 dark:text-gray-400">{{ CustomFieldTypeMapping[feld.type].human }}</span>
          </span>
      <span class="flex flex-wrap gap-2">
        <Badge
          v-if="feld.required"
          color="secondary"
          text="Pflichtfeld"
        />
        <Badge :text="feld.positions.includes('PUBLIC_ANMELDUNG') ? 'Formular' : 'Nur intern'" />
      </span>
        </span>
      </button>
      <ActionMenu :items="aktionen(feld, index)">
        <button
          type="button"
          class="-my-1.5 rounded-lg p-2 text-slate-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800"
          :aria-label="`Aktionen für ${feld.name}`"
        >
          <EllipsisHorizontalIcon class="size-5" />
        </button>
      </ActionMenu>
    </li>
  </ul>
</template>
