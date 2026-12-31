<script setup lang="ts">
import { BookmarkIcon, TrashIcon } from '@heroicons/vue/24/outline'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import type { ColumnFiltersState } from '@tanstack/vue-table'
import { ref } from 'vue'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import type { RouterInput } from '@codeanker/api'
import Button from '../UIComponents/Button.vue'
import TablePopover from './TablePopover.vue'

const { table, filters } = defineProps<{
  /** Name der Tabelle, zu der die Filter gehören */
  table: string
  filters: ColumnFiltersState
}>()

const emit = defineEmits<{ apply: [filters: ColumnFiltersState] }>()

const open = ref(false)
const name = ref('')

const queryClient = useQueryClient()
const queryKey = ['tableFilter', table]
const { data: saved } = useQuery({ queryKey, queryFn: () => apiClient.tableFilter.list.query({ table }) })

function onSettled() {
  return queryClient.invalidateQueries({ queryKey })
}

const { mutate: save, isPending } = useMutation({
  mutationFn: () => {
    // JSON macht aus Datumswerten ISO-Text, so wie ihn der Server speichert
    const value = JSON.parse(JSON.stringify(filters)) as RouterInput['tableFilter']['save']['filters']
    return apiClient.tableFilter.save.mutate({ table, name: name.value, filters: value })
  },
  onSuccess: () => {
    toast.success(`Filter „${name.value.trim()}“ gespeichert`)
    name.value = ''
    open.value = false
  },
  onError: () => toast.error('Der Filter konnte nicht gespeichert werden.'),
  onSettled,
})

const { mutate: remove } = useMutation({
  mutationFn: (id: string) => apiClient.tableFilter.remove.mutate({ id }),
  onError: () => toast.error('Der Filter konnte nicht gelöscht werden.'),
  onSettled,
})

function apply(next: ColumnFiltersState) {
  emit('apply', next)
  open.value = false
}
</script>

<template>
  <TablePopover
    v-model:open="open"
    :label="filters.length === 0 && saved?.length ? 'Gespeicherte Filter' : 'Filter speichern'"
    :disabled="filters.length === 0 && !saved?.length"
    plain
  >
    <template #trigger>
      <span>{{ filters.length === 0 && saved?.length ? 'Gespeicherte Filter' : 'Filter speichern' }}</span>
    </template>

    <form
      v-if="filters.length > 0"
      @submit.prevent="save()"
    >
      <label
        for="filter-name"
        class="font-medium"
        >Name des Filters</label
      >
      <input
        id="filter-name"
        v-model="name"
        type="text"
        required
        maxlength="60"
        autocomplete="off"
        placeholder="z.B. Offen ohne Foto"
        class="mt-1"
      />
      <Button
        type="submit"
        class="mt-3"
        full
        :disabled="isPending || name.trim() === ''"
      >
        Speichern
      </Button>
      <p class="mt-2 mb-0 text-sm text-gray-600 dark:text-gray-400">Nur du siehst deine gespeicherten Filter.</p>
    </form>

    <ul
      v-if="saved?.length"
      :class="{ 'mt-3 pt-3 border-t border-gray-200 dark:border-gray-700': filters.length > 0 }"
      class="max-h-60 overflow-y-auto"
      aria-label="Gespeicherte Filter"
    >
      <li
        v-for="filter in saved"
        :key="filter.id"
        class="flex items-center gap-x-1"
      >
        <button
          type="button"
          class="flex grow items-center gap-x-2 rounded-lg px-2 py-2 text-left hover:bg-primary-50 dark:hover:bg-primary-950"
          @click="apply(filter.filters)"
        >
          <BookmarkIcon class="size-5 shrink-0 text-primary-700 dark:text-primary-400" />
          {{ filter.name }}
        </button>
        <button
          type="button"
          class="rounded-lg p-2 text-gray-600 hover:text-red-700 dark:hover:text-red-400"
          :aria-label="`Filter „${filter.name}“ löschen`"
          @click="remove(filter.id)"
        >
          <TrashIcon class="size-5" />
        </button>
      </li>
    </ul>
  </TablePopover>
</template>
