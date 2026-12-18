<script setup lang="ts">
import { useDebounceFn } from '@vueuse/core'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  debounceMs?: number
  disabled?: boolean
  label?: string
  minLength?: number
  modelValue?: string
  placeholder?: string
}>(), {
  debounceMs: 350,
  disabled: false,
  label: 'Search',
  minLength: 2,
  modelValue: '',
  placeholder: undefined,
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const inputValue = ref(props.modelValue)

function normalizedSearchValue(value: string): string {
  const trimmed = value.trim()

  return trimmed.length >= props.minLength ? value : ''
}

function emitSearch(value: string): void {
  const nextValue = normalizedSearchValue(value)

  if (nextValue !== props.modelValue) {
    emit('update:modelValue', nextValue)
  }
}

const emitSearchSoon = useDebounceFn(emitSearch, () => props.debounceMs)

function onUpdate(value: unknown): void {
  inputValue.value = String(value ?? '')

  if (!inputValue.value.trim()) {
    emitSearchSoon.cancel()
    emitSearch('')
    return
  }

  void emitSearchSoon(inputValue.value)
}

watch(() => props.modelValue, (value) => {
  if (value !== inputValue.value) {
    inputValue.value = value
  }
})

onScopeDispose(emitSearchSoon.cancel)
</script>

<template>
  <UInput
    v-bind="$attrs"
    :aria-label="label"
    class="w-full sm:w-48"
    :disabled="disabled"
    icon="i-lucide-search"
    :model-value="inputValue"
    :placeholder="placeholder || label"
    type="search"
    @update:model-value="onUpdate"
  />
</template>
