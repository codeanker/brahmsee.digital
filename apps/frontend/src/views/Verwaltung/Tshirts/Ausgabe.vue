<script setup lang="ts">
import { rechneAusgabe, summe, type Mengen } from '@codeanker/api'
import { computed } from 'vue'

import { apiClient } from '@/api'
import MengenTabelle from '@/components/UIComponents/MengenTabelle.vue'
import BelegungsBalken from '@/components/UIComponents/BelegungsBalken.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import type { Tshirts } from './useTshirts'

const props = defineProps<{ tshirts: Tshirts; bearbeitbar: boolean }>()

const zeilen = computed(() => rechneAusgabe(props.tshirts.gruppen, props.tshirts.buchungen))
const fertig = computed(() => zeilen.value.filter(({ ausgegeben }) => ausgegeben))
const zusammen = (liste: { mengen: Mengen }[]) => liste.reduce((n, { mengen }) => n + summe(mengen), 0)
const jeGroesse = (id: string) => zeilen.value.reduce((n, { mengen }) => n + (mengen[id] ?? 0), 0)

const { mutate: hakeAb, isPending, variables } = useSpeichern(
  (input: { gruppeId: string; ausgegeben: boolean }) =>
    apiClient.tshirt.ausgabe.mutate({ veranstaltungId: props.tshirts.angebot.veranstaltungId, ...input }),
  { laedt: [['tshirt']], fehler: 'Die Ausgabe konnte nicht gespeichert werden.' }
)
/** Der Haken steht sofort, auch wenn der Server noch arbeitet */
const abgehakt = (id: string, ausgegeben: boolean) =>
  isPending.value && variables.value?.gruppeId === id ? variables.value.ausgegeben : ausgegeben
</script>

<template>
  <p v-if="zeilen.length === 0">Bisher hat niemand mit bestätigter Anmeldung ein T-Shirt bestellt.</p>
  <template v-else>
    <div class="mb-5 flex flex-wrap items-center gap-x-[18px] gap-y-2">
      <p
        class="mb-0 font-semibold"
        aria-live="polite"
      >
        {{ fertig.length }} von {{ zeilen.length }} Gruppen haben ihre T-Shirts, {{ zusammen(fertig) }} von
        {{ zusammen(zeilen) }} Stück
      </p>
      <BelegungsBalken
        class="w-80 max-w-full"
        :belegt="zusammen(fertig)"
        :plaetze="zusammen(zeilen)"
        label="Ausgegeben"
        ohne-text
      />
    </div>
    <MengenTabelle label="Ausgabe je Gruppe">
      <thead>
        <tr>
          <th scope="col">Ausgegeben an</th>
          <th
            v-for="{ id, name } in tshirts.groessen"
            :key="id"
            scope="col"
            class="text-right"
          >
            <!-- Kindergrößen wie 98/104 dürfen nach dem Strich umbrechen -->
            <template
              v-for="(teil, i) in name.split('/')"
              :key="i"
              ><template v-if="i > 0">/<wbr /></template>{{ teil }}</template
            >
          </th>
          <th
            scope="col"
            class="text-right"
          >
            Stück
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="({ gruppe, ausgegeben, mengen }, i) in zeilen"
          :key="gruppe.id"
          class="[&>*]:!py-1.5"
          :class="{ hinterlegt: i % 2 === 1 }"
        >
          <th
            scope="row"
            class="!font-medium"
          >
            <label class="mb-0 flex items-center gap-2.5">
              <input
                type="checkbox"
                class="size-[18px] shrink-0"
                :checked="abgehakt(gruppe.id, ausgegeben)"
                :disabled="!bearbeitbar || isPending"
                @change="hakeAb({ gruppeId: gruppe.id, ausgegeben: !ausgegeben })"
              />
              <span>
                {{ gruppe.name }}
                <span class="block text-sm font-normal text-slate-600 dark:text-gray-400 md:hidden">{{ summe(mengen) }} Stück</span>
              </span>
            </label>
          </th>
          <td
            v-for="{ id } in tshirts.groessen"
            :key="id"
            class="text-right"
            :class="{ 'text-slate-500 dark:text-gray-400': !mengen[id] }"
          >
            {{ mengen[id] ?? 0 }}
          </td>
          <td class="text-right font-semibold">{{ summe(mengen) }}</td>
        </tr>
      </tbody>
      <tfoot>
        <tr class="summe hinterlegt">
          <th scope="row">Zusammen</th>
          <td
            v-for="{ id } in tshirts.groessen"
            :key="id"
            class="text-right"
          >
            {{ jeGroesse(id) }}
          </td>
          <td class="text-right">{{ zusammen(zeilen) }}</td>
        </tr>
      </tfoot>
    </MengenTabelle>
  </template>
</template>
