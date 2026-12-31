<script setup lang="ts">
import { computed, ref } from 'vue'

import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import FormDialog from '@/components/UIComponents/FormDialog.vue'

const { vorhanden } = defineProps<{ vorhanden: string[] }>()
const emit = defineEmits<{ close: []; neu: [{ name: string; kinder: boolean }] }>()

const name = ref('')
const fuer = ref<'kinder' | 'erwachsene'>('erwachsene')
const doppelt = computed(() => vorhanden.some((andere) => andere.toLowerCase() === name.value.trim().toLowerCase()))
</script>

<template>
  <FormDialog
    title="Größe hinzufügen"
    description="Sie gilt nach dem Speichern der Einstellungen."
    action="Hinzufügen"
    :disabled="doppelt"
    @submit="emit('neu', { name: name.trim(), kinder: fuer === 'kinder' })"
    @close="emit('close')"
  >
    <BasicInput
      v-model="name"
      label="Bezeichnung"
      placeholder="z.B. 4XL"
      :maxlength="20"
      required
    />
    <p
      v-if="doppelt"
      class="mb-0 text-red-700 dark:text-red-400"
      role="alert"
    >
      Diese Größe gibt es schon.
    </p>
    <BasicSelect
      v-model="fuer"
      label="Für"
      :options="[
        { value: 'kinder', label: 'Kinder' },
        { value: 'erwachsene', label: 'Erwachsene' },
      ]"
    />
  </FormDialog>
</template>
