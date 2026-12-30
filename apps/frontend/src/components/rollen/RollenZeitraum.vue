<script setup lang="ts">
import BasicDatepicker from '@/components/BasicInputs/BasicDatepicker.vue'

const von = defineModel<Date | null>('von', { required: true })
const bis = defineModel<Date | null>('bis', { required: true })
</script>

<template>
  <div>
    <div class="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
      <BasicDatepicker
        v-model="von"
        label="Von"
        placeholder="ab sofort"
        :enable-time-picker="false"
      />
      <BasicDatepicker
        v-model="bis"
        label="Bis"
        placeholder="unbefristet"
        :enable-time-picker="false"
        :disabled-dates="{ to: von ?? new Date() }"
      />
    </div>
  </div>
</template>
