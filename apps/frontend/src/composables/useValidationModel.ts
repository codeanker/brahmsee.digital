import { computed } from 'vue'

import { type RuleFunction, watchAndValidateValue } from '@codeanker/validation'
import { required } from '@codeanker/validation/rules'
import { useFeldId } from './useFeldId'

export default function useValidationModel<T = unknown>(
  props: {
    id?: string
    name?: string
    label?: string
    rules?: RuleFunction[]
    required?: Parameters<typeof required>[0]
    modelValue: T
  },
  emit: (name: 'update:modelValue', ...args: any[]) => void
) {
  const feldId = useFeldId(props)
  const label = props.label || props.name || props.id || 'ohne Namen'

  // add required to rules if it is a param
  const rules = computed(() => [
    ...(props.rules ?? []),
    ...(props.required === undefined ? [] : [required(props.required)]),
  ])

  // Unter der Kennung des Feldes, damit sich gleich beschriftete Felder in einem Formular nicht vermischen
  const { errorMessage, meta } = watchAndValidateValue(() => props.modelValue, feldId.value, rules, label)

  // two way binding for the v-model
  const model = computed({
    get() {
      return props.modelValue
    },
    set(val) {
      emit('update:modelValue', val)
    },
  })
  return {
    model,
    feldId,
    errorMessage,
    valid: meta.valid,
    dirty: meta.dirty,
  }
}
