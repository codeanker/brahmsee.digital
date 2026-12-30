<script setup lang="ts">
import CustomFieldEingabe from '@/components/CustomFields/CustomField.vue'
import type { CustomField } from '@codeanker/api'
import type { Entwurf } from './entwurf'

defineProps<{
  fragen: CustomField[]
  /** Kurze Antworten stehen nebeneinander */
  zweispaltig?: boolean
}>()
const entwurf = defineModel<Entwurf>({ required: true })

const lang = ['BASIC_MULTI_SELECT', 'BASIC_RADIO', 'BASIC_TEXT_AREA', 'BASIC_EDITOR', 'BASIC_SWITCH', 'BASIC_CHECKBOX']
</script>

<template>
  <div
    class="grid gap-x-3.5 gap-y-5"
    :class="{ 'sm:grid-cols-2': zweispaltig }"
  >
    <template
      v-for="(frage, index) in fragen"
      :key="frage.id"
    >
      <div :class="{ 'sm:col-span-2': zweispaltig && lang.includes(frage.type) }">
        <CustomFieldEingabe
          v-model="entwurf.antworten[frage.id]"
          :field="frage"
        />
        <p
          v-if="frage.description"
          class="mb-0 mt-1.5 text-[13px] leading-[18px] text-slate-600 dark:text-gray-400"
        >
          {{ frage.description }}
        </p>
      </div>
      <slot
        v-if="index === 0"
        name="danach"
      />
    </template>
    <slot
      v-if="fragen.length === 0"
      name="danach"
    />
  </div>
</template>
