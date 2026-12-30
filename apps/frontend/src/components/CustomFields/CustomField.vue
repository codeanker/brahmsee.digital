<script setup lang="ts">
import { computed } from 'vue'

import BasicCheckbox from '@/components/BasicInputs/BasicCheckbox.vue'
import BasicCheckboxListe from '@/components/BasicInputs/BasicCheckboxListe.vue'
import BasicDatepicker from '@/components/BasicInputs/BasicDatepicker.vue'
import BasicEditor from '@/components/BasicInputs/BasicEditor.vue'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicInputNumber from '@/components/BasicInputs/BasicInputNumber.vue'
import BasicRadio from '@/components/BasicInputs/BasicRadio.vue'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import BasicSwitch from '@/components/BasicInputs/BasicSwitch.vue'
import BasicTextArea from '@/components/BasicInputs/BasicTextArea.vue'
import { type CustomField } from '@codeanker/api'
import { dayjs } from '@codeanker/helpers'

const props = defineProps<{
  field: CustomField
  modelValue: any
}>()

const emit = defineEmits<{
  'update:modelValue': [any]
}>()

const model = computed({
  get() {
    return props.modelValue
  },
  set(val) {
    emit('update:modelValue', val)
  },
})

/** Gespeichert wird nur der Tag. Mittags liegt er in jeder Zeitzone Europas auf demselben Datum. */
const datum = computed({
  get: () => (props.modelValue ? new Date(`${props.modelValue}T12:00:00`) : null),
  set: (tag: Date | null) => emit('update:modelValue', tag ? dayjs(tag).format('YYYY-MM-DD') : ''),
})
</script>

<template>
  <BasicInput
    v-if="field.type === 'BASIC_INPUT'"
    v-model="model"
    :label="field.name"
    :required="field.required"
  />
  <BasicTextArea
    v-if="field.type === 'BASIC_TEXT_AREA'"
    v-model="model"
    :label="field.name"
    :required="field.required"
  />
  <BasicEditor
    v-if="field.type === 'BASIC_EDITOR'"
    v-model="model"
    :label="field.name"
    :required="field.required"
  />
  <BasicSwitch
    v-if="field.type === 'BASIC_SWITCH'"
    v-model="model"
    :label="field.name"
    :required="field.required"
  />
  <BasicCheckbox
    v-if="field.type === 'BASIC_CHECKBOX'"
    v-model="model"
    :label="field.name"
    :required="field.required"
  />
  <BasicInputNumber
    v-if="field.type === 'BASIC_INPUT_NUMBER'"
    v-model="model"
    :label="field.name"
    :required="field.required"
    :min="0"
  />
  <BasicRadio
    v-if="field.type === 'BASIC_RADIO'"
    v-model="model"
    :label="field.name"
    :required="field.required"
    :options="field.options.map((o) => ({ label: o, value: o }))"
  />
  <BasicCheckboxListe
    v-if="field.type === 'BASIC_MULTI_SELECT'"
    v-model="model"
    :label="field.name"
    :required="field.required"
    :options="field.options"
  />
  <BasicDatepicker
    v-if="field.type === 'BASIC_DATE'"
    v-model="datum"
    :label="field.name"
    :required="field.required"
    :enable-time-picker="false"
    text-input
    placeholder="TT.MM.JJJJ"
  />
  <BasicSelect
    v-if="field.type === 'BASIC_SELECT' || field.type === 'BASIC_DROPDOWN'"
    v-model="model"
    :label="field.name"
    :required="field.required"
    :options="field.options.map((o) => ({ label: o, value: o }))"
  />
</template>
