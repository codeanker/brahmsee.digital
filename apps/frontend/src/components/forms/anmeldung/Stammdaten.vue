<script lang="ts" setup>
import { ref, computed } from 'vue'

import BasicDatepicker from '@/components/BasicInputs/BasicDatepicker.vue'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import { type Gender, GenderMapping, getEnumOptions } from '@codeanker/api'

export interface IStammdaten {
  firstname: string
  lastname: string
  gender: Gender | null
  birthday: Date | null
}

const props = withDefaults(
  defineProps<{
    modelValue: IStammdaten
    /** Bei Kontoinhabern kennen wir das Geburtsdatum nicht immer */
    geburtsdatumOptional?: boolean
    geburtsdatumHinweis?: string
  }>(),
  {}
)
const emit = defineEmits<{
  'update:modelValue': [IStammdaten]
}>()

const model = computed({
  get() {
    return props.modelValue
  },
  set(val) {
    emit('update:modelValue', val)
  },
})

const identificationOptions = ref(getEnumOptions(GenderMapping))
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="felder-zeile">
      <BasicInput
        v-model="model.firstname"
        label="Vorname"
        placeholder="Vornamen eingeben"
        required
      />
      <BasicInput
        v-model="model.lastname"
        label="Nachname"
        placeholder="Nachname eingeben"
        required
      />
    </div>
    <div class="felder-zeile">
      <BasicDatepicker
        v-model="model.birthday"
        label="Geburtsdatum"
        format="dd.MM.yyyy"
        :required="!geburtsdatumOptional"
        :disabled-dates="{
          from: new Date(),
        }"
        placeholder="TT.MM.JJJJ"
        :hinweis="geburtsdatumHinweis"
      />
      <BasicSelect
        :model-value="model.gender ?? undefined"
        label="Geschlecht"
        required
        :options="identificationOptions"
        @update:model-value="model.gender = $event as Gender"
      />
      <!-- Weitere kurze Angaben in derselben Zeile, z.B. die Gliederung -->
      <slot />
    </div>
  </div>
</template>
