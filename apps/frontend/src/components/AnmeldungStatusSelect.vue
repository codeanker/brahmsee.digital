<script setup lang="ts">
import { MenuItem } from '@headlessui/vue'
import { ChevronDownIcon } from '@heroicons/vue/24/outline'
import { computed, ref, watch } from 'vue'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import BasicDropdown from '@/components/BasicInputs/BasicDropdown.vue'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import { getAnmeldungStatusColor } from '@/helpers/getAnmeldungStatusColors'
import { type AnmeldungStatus, AnmeldungStatusMapping, getEnumOptions } from '@codeanker/api'

const props = defineProps<{
    status: AnmeldungStatus
    id: string
    /** Ohne dieses Recht steht nur der Status da */
    darfEntscheiden: boolean
  }>()

const emit = defineEmits<{
  changed: []
}>()

const currentStatus = ref(props.status)
// Beim Blättern und Filtern bleibt die Komponente stehen und bekommt nur eine andere Anmeldung
watch([() => props.id, () => props.status], () => (currentStatus.value = props.status))
const statusOptions = getEnumOptions(AnmeldungStatusMapping)
// Eine bestätigte Anmeldung endet über die Abmeldung, dort steht auch das Storno
const availableOptions = computed(() =>
  statusOptions.filter(({ value }) => value === 'BESTAETIGT' || (value === 'ABGELEHNT' && props.status !== 'BESTAETIGT'))
)

const getStatusHuman = computed(() => (anmeldungStatus) => {
  return statusOptions.find((status) => status.value === anmeldungStatus)?.label
})

const setStatus = async (status: AnmeldungStatus) => {
  const { verwaltungAnnehmen, verwaltungAblehnen } = apiClient.anmeldung
  try {
    await (status === 'BESTAETIGT' ? verwaltungAnnehmen : verwaltungAblehnen).mutate({ anmeldungId: props.id })
    emit('changed')
  } catch (error) {
    currentStatus.value = props.status
    toast.error(errorMessage(error, 'Der Status konnte nicht geändert werden.'))
  }
}
</script>

<template>
  <BasicDropdown
    :right="false"
    :append="true"
    class="w-full"
    :disabled="!darfEntscheiden"
    button-style="w-full min-w-52 text-left"
  >
    <template #buttonContent>
      <button
        type="button"
        class="input-style w-full text-left !flex justify-between items-center"
        :class="[!darfEntscheiden ? 'cursor-not-allowed' : 'hover:cursor-pointer']"
      >
        <slot>
          <div class="flex space-x-2 items-center">
            <div
              class="w-4 h-4 rounded-full shrink-0"
              :class="`bg-${getAnmeldungStatusColor(currentStatus)}-600`"
            />
            <span>{{ getStatusHuman(currentStatus) }}</span>
          </div>
          <ChevronDownIcon
            v-if="darfEntscheiden"
            class="h-5 text-gray-600 dark:text-gray-400"
          />
        </slot>
      </button>
    </template>
    <template #dropdownContent>
      <MenuItem
        as="div"
        class=""
      >
        <button
          v-for="statusOption in availableOptions"
          :key="statusOption.value"
          type="button"
          class="hover:bg-primary-50 dark:hover:bg-gray-950 rounded items-center flex p-2 w-full space-x-2 text-left"
          @click="(currentStatus = statusOption.value) && setStatus(statusOption.value)"
        >
          <div
            class="w-4 h-4 rounded-full shrink-0"
            :class="`bg-${getAnmeldungStatusColor(statusOption.value)}-600`"
          />
          <div>
            <div class="">
              {{ statusOption.label }}
            </div>
            <div class="text-sm text-gray-600 dark:text-gray-400">
              {{ statusOption.description }}
            </div>
          </div>
        </button>
      </MenuItem>
    </template>
  </BasicDropdown>
</template>
