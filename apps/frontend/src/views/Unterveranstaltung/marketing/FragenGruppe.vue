<script setup lang="ts">
import { Bars2Icon, EllipsisHorizontalIcon } from '@heroicons/vue/24/outline'
import { ref, watch } from 'vue'

import ActionMenu from '@/components/UIComponents/ActionMenu.vue'
import { useSortable } from '@/composables/useSortable'
import { htmlToText } from '@/helpers/htmlToText'
import type { Frage } from './FrageFormular.vue'

const props = defineProps<{
  name: string
  fragen: Frage[]
  /** Diese Frage ist gerade geöffnet */
  aktivId?: string
}>()

const emit = defineEmits<{ open: [frage: Frage]; remove: [frage: Frage]; order: [ids: string[]] }>()

const liste = ref<Frage[]>([])
watch(
  () => props.fragen,
  (fragen) => (liste.value = [...fragen]),
  { immediate: true }
)

const { grabbed, grip, row, moveAndSave } = useSortable(liste, () =>
  emit(
    'order',
    liste.value.map(({ id }) => id)
  )
)

const aktionen = (frage: Frage, index: number) => [
  ...(index > 0 ? [{ name: 'Nach oben', onSelect: () => moveAndSave(index, index - 1) }] : []),
  ...(index < liste.value.length - 1 ? [{ name: 'Nach unten', onSelect: () => moveAndSave(index, index + 1) }] : []),
  { name: 'Löschen', danger: true, onSelect: () => emit('remove', frage) },
]
</script>

<template>
  <section>
    <h2 class="mb-2.5 text-lg font-semibold">{{ name }}</h2>
    <ul class="flex flex-col gap-2.5">
      <li
        v-for="(frage, index) in liste"
        :key="frage.id"
        v-bind="row(index)"
        class="flex items-start gap-3 rounded-xl border px-3.5 py-3"
        :class="[
          frage.id === aktivId
            ? 'border-primary-700 bg-primary-50 dark:bg-primary-950'
            : 'border-gray-200 bg-white dark:border-gray-700 dark:bg-transparent',
          { 'opacity-60': grabbed === index },
        ]"
      >
        <button
          type="button"
          class="cursor-grab rounded p-1 text-slate-600 dark:text-gray-400"
          :aria-label="`${frage.question} verschieben, Platz ${index + 1} von ${liste.length}`"
          title="Ziehen oder mit den Pfeiltasten verschieben"
          v-bind="grip(index)"
        >
          <Bars2Icon class="size-5" />
        </button>
        <button
          type="button"
          class="min-w-0 grow text-left"
          :aria-pressed="frage.id === aktivId"
          @click="emit('open', frage)"
        >
          <span class="block break-words font-semibold">{{ frage.question }}</span>
          <span class="line-clamp-2 text-slate-600 dark:text-gray-400">{{ htmlToText(frage.answer) }}</span>
        </button>
        <ActionMenu :items="aktionen(frage, index)">
          <button
            type="button"
            class="-my-1 rounded-lg p-2 text-slate-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800"
            :aria-label="`Aktionen für ${frage.question}`"
          >
            <EllipsisHorizontalIcon class="size-5" />
          </button>
        </ActionMenu>
      </li>
    </ul>
  </section>
</template>
