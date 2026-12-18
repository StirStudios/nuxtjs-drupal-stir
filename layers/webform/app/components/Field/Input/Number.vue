<script setup lang="ts">
import type { WebformFieldProps } from '#stir/types'
import { inputIdInjectionKey } from '@nuxt/ui/composables/useFormField'
import { clampNumberToBounds } from '#stir/utils/formInputUtils'
import { resolveUiFieldVariant } from '#stir/utils/nuxtUiProps'

const props = defineProps<{
  field: WebformFieldProps
  fieldName: string
  state: Record<string, string | number>
  floatingLabel?: boolean
}>()

const webform = useStirWebformTheme()
const fieldVariant = computed(() => resolveUiFieldVariant(webform.fieldVariant))
const injectedInputId = inject(inputIdInjectionKey, undefined)
const fallbackId = useId()
const id = computed(() => injectedInputId?.value ?? fallbackId)
const isRequired = computed(() => props.field['#required'] === true)
// Like a select, the steppers frame the control, so a floating label rests on
// its border instead of inside it.
const inputUi = computed(() => props.floatingLabel
  ? { base: webform.compactControlClass }
  : {})

const minValue = computed(() => {
  const value = Number(props.field['#min'])

  return Number.isFinite(value) ? value : undefined
})

const maxValue = computed(() => {
  const value = Number(props.field['#max'])

  if (!Number.isFinite(value)) return undefined
  if (minValue.value === undefined) return value

  return Math.max(minValue.value, value)
})

const bounds = computed(() => ({
  min: minValue.value ?? Number.NEGATIVE_INFINITY,
  max: maxValue.value,
}))

const stepValue = computed(() => {
  const value = Number(props.field['#step'])

  return Number.isFinite(value) && value > 0 ? value : 1
})
// Only Drupal's own placeholder: showing the minimum here looked like an
// entered value, so visitors believed they had answered.
const placeholder = computed(() => props.field['#placeholder']
  ? String(props.field['#placeholder']).trim()
  : '')

const defaultValue = computed(() => {
  const rawDefault =
    props.field['#defaultValue'] ??
    props.field['#value']
  const numberValue = Number(rawDefault)

  if (Number.isFinite(numberValue)) {
    return clampNumberToBounds(numberValue, bounds.value)
  }

  return undefined
})

const modelValue = computed<number | undefined>({
  get() {
    const rawValue = props.state[props.fieldName]

    if (rawValue === '' || rawValue === null || rawValue === undefined) {
      return defaultValue.value
    }

    const numberValue = Number(rawValue)

    if (Number.isFinite(numberValue)) {
      return clampNumberToBounds(numberValue, bounds.value)
    }

    return defaultValue.value
  },
  set(value) {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      props.state[props.fieldName] = ''
      return
    }

    const clampedValue = clampNumberToBounds(value, bounds.value)

    props.state[props.fieldName] = clampedValue
  },
})

useEarlyInput((value) => {
  modelValue.value = value.trim() ? Number(value) : undefined
})
</script>

<template>
  <div class="relative">
    <UInputNumber
      :id="id"
      v-model="modelValue"
      :aria-required="isRequired || undefined"
      :class="[webform.fieldInput, webform.fieldText]"
      :decrement="{ size: 'sm', color: 'neutral' }"
      :increment="{ size: 'sm', color: 'neutral' }"
      :max="maxValue"
      :min="minValue"
      name=""
      :placeholder="placeholder"
      :step="stepValue"
      :ui="inputUi"
      :variant="fieldVariant"
    />
    <label
      v-if="floatingLabel"
      :class="[webform.labels.staticFloatingClass, isRequired && webform.labels.requiredClass]"
      :for="id"
    >
      {{ field['#title'] }}
    </label>
  </div>
</template>
