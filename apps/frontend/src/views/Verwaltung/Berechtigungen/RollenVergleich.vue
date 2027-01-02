<script setup lang="ts">
import { EyeIcon, PencilSquareIcon } from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'

import { apiClient } from '@/api'
import Loading from '@/components/UIComponents/Loading.vue'
import { bereiche, stufeVon, type BereichKey } from '@codeanker/api'

const { data } = useQuery({ queryKey: ['rolle', 'list'], queryFn: () => apiClient.rolle.list.query() })

const kurz: Partial<Record<BereichKey, string>> = {
  ausschreibungen: 'Ausschreibungen',
  accounts: 'Accounts und Rollen',
}
const rollen = computed(() => [
  { id: 'system-admin', name: 'System Admin', stufe: () => 'bearbeiten' as const },
  ...(data.value?.rollen ?? []).map(({ id, name, rechte }) => ({
    id,
    name,
    stufe: (bereich: BereichKey) => stufeVon(rechte, bereich),
  })),
])

const inGliederungen = computed(() => {
  const namen = (data.value?.rollen ?? []).filter(({ geltung }) => geltung === 'GLIEDERUNG').map(({ name }) => name)
  if (namen.length === 0) return ''
  if (namen.length === 1) return `${namen[0]} sieht nur die eigene Gliederung.`
  return `${namen.slice(0, -1).join(', ')} und ${namen.at(-1)} sehen nur ihre eigene Gliederung.`
})
</script>

<template>
  <Loading
    v-if="!data"
    color="primary"
  />
  <template v-else>
    <div class="mb-4 flex flex-wrap items-center gap-x-7 gap-y-2">
      <span class="flex items-center gap-2"
        ><span class="zeichen"><PencilSquareIcon class="size-[18px]" /></span>Bearbeiten</span
      >
      <span class="flex items-center gap-2.5"><EyeIcon class="size-5" />Ansehen</span>
      <span class="flex items-center gap-2"
        ><span
          class="text-gray-600 dark:text-gray-400"
          aria-hidden="true"
          >–</span
        >Kein Zugriff</span
      >
      <span class="text-gray-600 dark:text-gray-400">{{ inGliederungen }}</span>
    </div>
    <div
      class="overflow-x-auto"
      tabindex="0"
      role="region"
      aria-label="Vergleich der Rollen"
    >
      <table class="w-full min-w-[960px] table-fixed">
        <thead>
          <tr class="border-b-2 border-gray-300 align-bottom dark:border-gray-700">
            <th
              scope="col"
              class="sticky left-0 w-[19%] bg-white px-1.5 py-3 text-left font-semibold dark:bg-dark-primary"
            >
              Bereich
            </th>
            <th
              v-for="{ id, name } in rollen"
              :key="id"
              scope="col"
              lang="de"
              class="hyphens-auto px-1 py-3 text-center text-sm font-semibold leading-tight"
            >
              <RouterLink
                :to="{ name: 'Berechtigungen Rolle', params: { rolleId: id } }"
                class="hover:underline"
                >{{ name }}</RouterLink
              >
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="{ key, label } in bereiche"
            :key="key"
            class="group even:bg-gray-50 dark:even:bg-gray-800"
          >
            <th
              scope="row"
              class="sticky left-0 bg-white px-2 py-2 text-left font-medium group-even:bg-gray-50 dark:bg-dark-primary dark:group-even:bg-gray-800"
            >
              {{ kurz[key] ?? label }}
            </th>
            <td
              v-for="{ id, stufe } in rollen"
              :key="id"
              class="h-11 text-center"
            >
              <span
                v-if="stufe(key) === 'bearbeiten'"
                class="zeichen"
                ><PencilSquareIcon class="size-[18px]" /><span class="sr-only">Bearbeiten</span></span
              >
              <template v-else-if="stufe(key) === 'ansehen'"
                ><EyeIcon class="mx-auto size-5" /><span class="sr-only">Ansehen</span></template
              >
              <template v-else
                ><span
                  class="text-gray-600 dark:text-gray-400"
                  aria-hidden="true"
                  >–</span
                ><span class="sr-only">Kein Zugriff</span></template
              >
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </template>
</template>

<style scoped>
.zeichen {
  @apply inline-flex size-[27px] items-center justify-center rounded-md bg-primary-200 text-primary-800;
}
</style>
