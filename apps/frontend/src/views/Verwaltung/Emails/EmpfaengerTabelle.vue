<script setup lang="ts">
import { createColumnHelper } from '@tanstack/vue-table'
import { computed, h } from 'vue'

import DataTable from '@/components/Table/DataTable.vue'
import { lokaleQuery } from '@/components/Table/lokaleQuery'
import { mehrzahl } from '@/helpers/mehrzahl'
import type { RouterOutput } from '@codeanker/api'

type Zeile = RouterOutput['email']['empfaenger']['liste'][number]
const { liste, laedt = false } = defineProps<{ liste: Zeile[]; laedt?: boolean }>()
const emit = defineEmits<{ neu: [] }>()

const enthaelt = (text: string, suche: string) => text.toLowerCase().includes(suche.trim().toLowerCase())
const adressenSichtbar = liste.some(({ email }) => email !== '')

const column = createColumnHelper<Zeile>()
const columns = [
  column.accessor('name', {
    id: 'name',
    header: 'An',
    enableSorting: true,
    enableColumnFilter: true,
    cell: ({ row: { original } }) => [
      h('span', { class: 'font-medium' }, original.name),
      original.personen > 0 &&
        h('span', { class: 'block text-sm text-slate-600 dark:text-gray-400' }, mehrzahl(original.personen, 'Person', 'Personen')),
    ],
    meta: { filter: { type: 'text', label: adressenSichtbar ? 'Name oder E-Mail' : 'Name' } },
  }),
  column.accessor('email', { header: 'E-Mail', meta: { hidden: !adressenSichtbar, mobil: 'text', class: { body: '[overflow-wrap:anywhere]' } } }),
  column.accessor('gliederung', {
    id: 'gliederung',
    header: 'Gliederung',
    enableSorting: true,
    enableColumnFilter: true,
    meta: {
      mobil: 'text',
      filter: {
        type: 'multi-select',
        options: async () =>
          Array.from(new Set(liste.map(({ gliederung }) => gliederung)))
            .sort((a, b) => a.localeCompare(b, 'de'))
            .map((name) => ({ value: name, label: name })),
      },
    },
  }),
]
const query = lokaleQuery<Zeile>(
  { zeilen: computed(() => liste), isFetching: computed(() => laedt), refetch: () => emit('neu') },
  {
    sortierung: { name: ({ name }) => name, gliederung: ({ gliederung }) => gliederung },
    filter: {
      name: ({ name, email }, suche: string) => enthaelt(name, suche) || enthaelt(email, suche),
      gliederung: ({ gliederung }, namen: string[]) => namen.length === 0 || namen.includes(gliederung),
    },
  }
)

</script>

<template>
  <DataTable
    :query="query"
    :columns="columns"
    storage-key="email-empfaenger"
    :einheit="['Adresse', 'Adressen']"
    nur-lesen
  />
</template>
