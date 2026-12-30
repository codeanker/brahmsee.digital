<script lang="ts">
import type { NahrungsmittelIntoleranz } from '@codeanker/api'
import type { Essgewohnheit } from './essgewohnheitIcons'

export interface IEssgewohnheiten {
  /** Null, solange niemand gewählt hat */
  essgewohnheit: Essgewohnheit | null
  intoleranzen: Record<NahrungsmittelIntoleranz, boolean>
  weitereIntoleranzen: string[]
}
</script>

<script setup lang="ts">
import ChipKnopf from '@/components/UIComponents/ChipKnopf.vue'
import { EssgewohnheitMapping, NahrungsmittelIntoleranzMapping, getEnumOptions } from '@codeanker/api'
import AllergienFeld from './AllergienFeld.vue'
import { essgewohnheitIcons } from './essgewohnheitIcons'

const model = defineModel<IEssgewohnheiten>({ required: true })

</script>

<template>
  <div class="flex flex-col gap-3.5">
    <fieldset>
      <legend class="mb-2 font-medium">Essgewohnheit</legend>
      <div class="flex flex-wrap gap-2">
        <ChipKnopf
          v-for="{ value, label } in getEnumOptions(EssgewohnheitMapping)"
          :key="value"
          :aktiv="model.essgewohnheit === value"
          @click="model.essgewohnheit = value"
        >
          <img
            :src="essgewohnheitIcons[value]"
            alt=""
            class="size-[18px] dark:invert"
          />
          {{ label }}
        </ChipKnopf>
      </div>
    </fieldset>
    <fieldset>
      <legend class="mb-2 font-medium">Unverträglichkeiten</legend>
      <div class="flex flex-wrap gap-2">
        <ChipKnopf
          v-for="{ value, label } in getEnumOptions(NahrungsmittelIntoleranzMapping)"
          :key="value"
          :aktiv="model.intoleranzen[value]"
          @click="model.intoleranzen[value] = !model.intoleranzen[value]"
        >
          {{ label }}
        </ChipKnopf>
      </div>
    </fieldset>
    <AllergienFeld
      v-model="model.weitereIntoleranzen"
      label="Weitere Unverträglichkeiten"
    />
  </div>
</template>
