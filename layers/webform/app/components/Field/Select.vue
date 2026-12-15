<script setup lang="ts">
import type { WebformFieldProps } from '#stir/types'
import { inputIdInjectionKey } from '@nuxt/ui/composables/useFormField'
import { breakpointsTailwind, useBreakpoints, useEventBus } from '@vueuse/core'
import { USelect, USelectMenu } from '#components'
import { transformOptions } from '#stir-webform/utils/transformUtils'
import {
  resolveUiButtonVariant,
  resolveUiFieldVariant,
} from '#stir/utils/nuxtUiProps'

const props = defineProps<{
  field?: WebformFieldProps
  fieldName: string
  state: Record<string, string>
  items?: Record<string, string> | Array<{ label: string; value: string }>
  placeholder?: string
  floatingLabel?: boolean
  disabled?: boolean
}>()

const webform = useStirWebformTheme()
const portal = useOverlayPortal()
const injectedInputId = inject(inputIdInjectionKey, undefined)
const fallbackId = useId()
const id = computed(() => injectedInputId?.value ?? fallbackId)
const buttonVariant = computed(() => resolveUiButtonVariant(webform.fieldVariant, 'outline'))
const fieldVariant = computed(() => resolveUiFieldVariant(webform.fieldVariant))
const isRequired = computed(() => props.field?.['#required'] === true)
const selectUi = computed(() => props.floatingLabel
  ? { base: webform.compactControlClass }
  : {})

const tabBus = useEventBus<string>('tab-changed')

const selectItems = computed(() => {
  if (Array.isArray(props.items)) return props.items
  if (props.items && typeof props.items === 'object') {
    return transformOptions(props.items)
  }
  return props.field ? transformOptions(props.field['#options'] ?? {}) : []
})

const renderAsButtons = computed(() => props.fieldName === 'tabs')
// Webform stores a list for a multiple select.
const isMultiple = computed(() => props.field?.['#multiple'] === true)
// Long lists, such as countries, and selects Webform enhances are searchable.
const isSearchable = computed(() =>
  selectItems.value.length > 50
  || Boolean(props.field?.['#select2'] || props.field?.['#choices'] || props.field?.['#chosen']),
)

// Smaller screens: the buttons scroll sideways in one row, as the Tabs
// paragraph's do, with the chosen one kept in view.
const buttonRow = useTemplateRef<HTMLElement>('buttonRow')
const isMobile = useBreakpoints(breakpointsTailwind, { ssrWidth: 1024 }).smaller('lg')
const { fade: buttonRowFade, center } = useScrollRow(buttonRow, isMobile)

const handleButtonClick = (value: string, event: MouseEvent) => {
  if (props.disabled) return
  props.state[props.fieldName] = value
  tabBus.emit(value)
  center(event.currentTarget as HTMLElement | null)
}
</script>

<template>
  <template v-if="renderAsButtons">
    <!-- The padding keeps focus rings clear of the scrolling row's edge. -->
    <div
      ref="buttonRow"
      :class="[
        'flex gap-2 overflow-x-auto [scrollbar-width:none] max-lg:-m-1 max-lg:p-1 lg:flex-wrap lg:overflow-visible',
        buttonRowFade,
      ]"
    >
      <UButton
        v-for="item in selectItems"
        :key="item.value"
        :active="state[fieldName] === item.value"
        active-color="primary"
        active-variant="solid"
        :aria-pressed="state[fieldName] === item.value"
        class="shrink-0 whitespace-nowrap lg:whitespace-normal"
        :disabled="props.disabled"
        :label="item.label"
        :variant="buttonVariant"
        @click="handleButtonClick(item.value, $event)"
      />
    </div>
  </template>
  <div v-else class="relative">
    <component
      :is="isSearchable ? USelectMenu : USelect"
      :id="id"
      v-model="state[fieldName]"
      :class="['w-full', webform.fieldText]"
      :disabled="props.disabled"
      :items="selectItems"
      :multiple="isMultiple"
      :placeholder="placeholder || 'Select'"
      :portal="portal"
      :required="isRequired"
      :ui="selectUi"
      value-key="value"
      :variant="fieldVariant"
    />
    <label
      v-if="floatingLabel"
      :class="[webform.labels.staticFloatingClass, isRequired && webform.labels.requiredClass]"
      :for="id"
    >
      {{ field?.['#title'] }}
    </label>
  </div>
</template>
