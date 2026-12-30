<script setup lang="ts">
import { LockClosedIcon } from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'

import { apiClient } from '@/api'
import Loading from '@/components/UIComponents/Loading.vue'
import { festeRollen, geltungText } from './geltungen'

const { data } = useQuery({ queryKey: ['rolle', 'list'], queryFn: () => apiClient.rolle.list.query() })

const zeilen = computed(() => {
  if (!data.value) return []
  const fest = (id: keyof typeof festeRollen, personen: string) => ({ id, ...festeRollen[id], personen, fest: true })
  return [
    fest('system-admin', String(data.value.systemAdmins)),
    ...data.value.rollen.map(({ id, name, beschreibung, geltung, personen }) => ({
      id,
      name,
      beschreibung,
      geltung: geltungText(geltung),
      personen: String(personen),
      fest: false,
    })),
    fest('benutzer', 'alle Accounts'),
  ]
})
</script>

<template>
  <Loading
    v-if="!data"
    color="primary"
  />
  <div
    v-else
    class="overflow-x-auto"
  >
    <table class="w-full">
      <thead>
        <tr class="border-b-2 border-slate-300 text-left dark:border-gray-700 [&_th]:px-2.5 [&_th]:py-3.5 [&_th]:font-semibold">
          <th
            scope="col"
            class="md:w-[46%]"
          >
            Rolle
          </th>
          <th
            scope="col"
            class="max-md:hidden"
          >
            Gilt für
          </th>
          <th
            scope="col"
            class="text-right max-md:hidden"
          >
            Personen
          </th>
          <th
            scope="col"
            class="max-md:hidden"
          >
            <span class="sr-only">Fest</span>
          </th>
          <th scope="col"><span class="sr-only">Aktion</span></th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="rolle in zeilen"
          :key="rolle.id"
          class="even:bg-slate-50 dark:even:bg-slate-800 [&_td]:px-2.5 [&_td]:py-2"
        >
          <td>
            <span class="block font-semibold">{{ rolle.name }}</span>
            <span class="block text-sm text-slate-600 dark:text-gray-400">{{ rolle.beschreibung }}</span>
            <span class="block text-sm text-slate-600 dark:text-gray-400 md:hidden"
              >{{ rolle.geltung }}, {{ rolle.personen === '1' ? '1 Person' : /\d/.test(rolle.personen) ? `${rolle.personen} Personen` : rolle.personen }}</span
            >
          </td>
          <td class="max-md:hidden">{{ rolle.geltung }}</td>
          <td
            class="text-right max-md:hidden"
            :class="{ 'text-slate-600 dark:text-gray-400': rolle.id === 'benutzer' }"
          >
            {{ rolle.personen }}
          </td>
          <td class="w-32 max-md:hidden">
            <span
              v-if="rolle.fest"
              class="ml-2 inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-sm font-medium text-slate-600 dark:border-gray-700 dark:bg-slate-900 dark:text-gray-400"
            >
              <LockClosedIcon
                class="size-3.5"
                aria-hidden="true"
              />
              fest
            </span>
          </td>
          <td class="text-right">
            <RouterLink
              :to="{ name: 'Berechtigungen Rolle', params: { rolleId: rolle.id } }"
              class="font-semibold text-primary-700 underline dark:text-primary-400"
              :aria-label="`${rolle.name} ${rolle.fest ? 'ansehen' : 'bearbeiten'}`"
              >{{ rolle.fest ? 'Ansehen' : 'Bearbeiten' }}</RouterLink
            >
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
