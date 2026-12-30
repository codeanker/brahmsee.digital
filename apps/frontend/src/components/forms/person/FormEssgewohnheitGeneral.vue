<script lang="ts">
import type { EssgewohnheitMapping as Mapping, NahrungsmittelIntoleranz } from '@codeanker/api'

type Essgewohnheit = keyof typeof Mapping

export interface IEssgewohnheiten {
  essgewohnheit: Essgewohnheit
  intoleranzen: Record<NahrungsmittelIntoleranz, boolean>
  weitereIntoleranzen: string[]
}
</script>

<script setup lang="ts">
import { ref, watch } from 'vue'

import carrotRegular from '@/assets/images/icons/carrot-regular.svg'
import seedlingRegular from '@/assets/images/icons/seedling-regular.svg'
import steakRegular from '@/assets/images/icons/steak-regular.svg'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import ChipKnopf from '@/components/UIComponents/ChipKnopf.vue'
import { EssgewohnheitMapping, NahrungsmittelIntoleranzMapping, getEnumOptions } from '@codeanker/api'

const model = defineModel<IEssgewohnheiten>({ required: true })

const icons: Record<Essgewohnheit, string> = {
  OMNIVOR: steakRegular,
  VEGETARISCH: carrotRegular,
  VEGAN: seedlingRegular,
}

const alsListe = (text: string) => [
  ...new Set(
    text
      .split(',')
      .map((eintrag) => eintrag.trim())
      .filter(Boolean)
  ),
]

const weitere = ref('')
// Der getippte Text bleibt stehen, solange er zur Liste passt. Nach dem Verwerfen zeigt das Feld wieder den alten Stand.
watch(
  () => model.value.weitereIntoleranzen,
  (liste) => {
    if (liste.join() !== alsListe(weitere.value).join()) weitere.value = liste.join(', ')
  },
  { immediate: true }
)

function setzeWeitere(text = '') {
  weitere.value = text
  model.value.weitereIntoleranzen = alsListe(text)
}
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
            :src="icons[value]"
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
    <BasicInput
      :model-value="weitere"
      label="Weitere Unverträglichkeiten"
      placeholder="zum Beispiel Nüsse, Erdbeeren"
      @update:model-value="setzeWeitere"
    />
  </div>
</template>
