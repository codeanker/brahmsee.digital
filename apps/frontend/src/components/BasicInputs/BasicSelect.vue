<script setup lang="ts">
import { Listbox, ListboxButton, ListboxLabel, ListboxOptions, ListboxOption } from '@headlessui/vue'
import { CheckIcon, ChevronDownIcon } from '@heroicons/vue/24/outline'

import { computed, useTemplateRef } from 'vue'

import { useSchwebeliste } from '../../composables/useSchwebeliste'
import useValidationModel from '../../composables/useValidationModel'

import BasicValidationFeedback from './components/BasicValidationFeedback.vue'
import { type BasicInputDefaultProps } from './defaultProps'
import cn from '@/helpers/cn'

export interface Option {
  label: string
  description?: string
  value: string | number
  disabled?: boolean
  /** Klasse für einen Farbpunkt vor dem Text, z.B. bei einem Status */
  dotClass?: string
}

const props = defineProps<
  BasicInputDefaultProps<string | number | string[] | number[]> & {
    options: Option[]

    multiple?: boolean
  }
>()

const emit = defineEmits<{
  'update:modelValue': [string | number | undefined]
}>()
const { model, errorMessage, feldId } = useValidationModel(props, emit)

/** Der längste Eintrag bestimmt die Breite, damit das Feld beim Wechseln nicht springt */
const laengster = computed(() =>
  [props.placeholder ?? 'Bitte wählen...', ...props.options.map(({ label }) => label)].reduce((a, b) => (b.length > a.length ? b : a))
)

const lage = useSchwebeliste(useTemplateRef<HTMLElement>('knopf'), useTemplateRef<HTMLElement>('liste'), 320)

const dotClass = computed(() => props.options.find(({ value }) => value === model.value)?.dotClass)
</script>

<template>
  <div
    :id="id"
    :data-breite="breite ?? 'auswahl'"
    :data-error-scroll-anchor="feldId"
  >
    <Listbox
      v-model="model"
      as="div"
      :name="id || name || label"
      :multiple="props.multiple"
      :disabled="disabled"
    >
      <ListboxLabel
        v-if="label"
        class="mb-1.5 block font-medium"
      >
        <span>{{ label }}</span>
        <span
          v-if="required"
          class="text-danger-600"
        >
          *
        </span>
      </ListboxLabel>
      <ListboxButton
        ref="knopf"
        class="input-style !flex flex-row items-center gap-x-2 justify-between">
        <span
          v-if="dotClass"
          class="size-2.5 shrink-0 rounded-full"
          :class="dotClass"
          aria-hidden="true"
        />
        <span
:class="cn('laengster-eintrag min-w-0 grow text-start', { 'text-gray-600 dark:text-gray-400': disabled })"
          :data-laengster="laengster"
        >
          {{
            (multiple && Array.isArray(model)
              ? model.map((value) => options.find((option) => option.value === value)?.label).join(', ')
              : options.find((option) => option.value === model)?.label) ||
            placeholder ||
            'Bitte wählen...'
          }}
        </span>
        <ChevronDownIcon class="h-5 shrink-0 text-gray-600 dark:text-gray-400 self-end" />
      </ListboxButton>
      <div class="relative">
        <transition
          leave-active-class="transition ease-in duration-100"
          leave-from-class="opacity-100"
          leave-to-class="opacity-0"
        >
          <ListboxOptions
            ref="liste"
            :style="lage"
            class="z-20 overflow-auto rounded-md bg-white py-1 text-base shadow-lg ring-1 ring-black/5 focus:outline-none dark:bg-gray-900 dark:ring-gray-700"
          >
            <ListboxOption
              v-for="option in options"
              v-slot="{ active, selected }"
              :key="option.value"
              :value="option.value"
              :disabled="option.disabled"
            >
              <div
                :class="[
                  active ? 'bg-primary-600 text-white' : 'text-gray-900 dark:text-gray-200',
                  selected && !active ? 'bg-primary-200 dark:bg-primary-900' : '',
                  'relative cursor-default select-none px-3 py-2 group',
                  'flex flex-row gap-x-4 items-center',
                ]"
              >
                <CheckIcon
                  class="h-4"
                  :class="selected ? 'text-primary-600 group-hover:text-white' : 'invisible'"
                />
                <span
                  v-if="option.dotClass"
                  class="size-2.5 shrink-0 rounded-full"
                  :class="option.dotClass"
                  aria-hidden="true"
                />
                <div class="flex flex-col">
                  <span>{{ option.label }}</span>
                  <span class="text-xs mb-1">{{ option.description }}</span>
                </div>
              </div>
            </ListboxOption>
          </ListboxOptions>
        </transition>
      </div>
    </Listbox>
    <p
      v-if="hinweis"
      class="mb-0 mt-1.5 text-sm text-gray-600 dark:text-gray-400"
    >
      {{ hinweis }}
    </p>
    <BasicValidationFeedback :error-message="errorMessage" />
  </div>
</template>
