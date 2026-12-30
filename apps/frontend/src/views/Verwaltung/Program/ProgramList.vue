<script setup lang="ts">
import type { RouterOutput } from '@codeanker/api'
import { dayjs, groupBy } from '@codeanker/helpers'
import { computed } from 'vue'

const props = defineProps<{ programm: RouterOutput['program']['list'] }>()

const programmGroups = computed(() =>
  groupBy(props.programm, (item) => dayjs(item.startingAt).format('dddd, DD. MMMM'))
)
</script>

<template>
  <table class="w-full select-none">
    <thead>
      <tr class="*:p-4 font-bold">
        <td>Startzeit</td>
        <td>Endzeit</td>
        <td>Programmpunkt</td>
        <td>Ort</td>
        <td>Verantwortlich</td>
      </tr>
    </thead>
    <tbody>
      <template v-if="programm.length > 0">
        <template
          v-for="(list, timestamp) in programmGroups"
          :key="timestamp"
        >
          <tr class="text-xl font-bold bg-slate-50 dark:bg-slate-900/90 border-t-2">
            <td
              colspan="5"
              class="p-4"
            >
              {{ timestamp }}
            </td>
          </tr>
          <tr
            v-for="(row, index) in list"
            :key="index"
            class="*:p-2"
          >
            <td>
              <strong>{{ dayjs(row.startingAt).format('HH:mm [Uhr]') }}</strong>
            </td>
            <td>
              <strong>{{ dayjs(row.endingAt).format('HH:mm [Uhr]') }}</strong>
            </td>
            <td>{{ row.name }}</td>
            <td>{{ row.location }}</td>
            <td>{{ row.responsible }}</td>
          </tr>
        </template>
      </template>
      <template v-else>
        <tr>
          <td
            colspan="5"
            class="p-4 text-center"
          >
            <i>Es gibt noch keine Programmpunkte</i>
          </td>
        </tr>
      </template>
    </tbody>
  </table>
</template>
