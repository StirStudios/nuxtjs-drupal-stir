<script setup lang="ts">
import type { UiFieldVariant } from '#stir/utils/nuxtUiProps'

type SelectItem = {
  label: string
  value: string
}

defineProps<{
  invalid?: boolean
  items: SelectItem[]
  placeholder?: string
  variant?: UiFieldVariant
}>()

const model = defineModel<string>({ required: true })
</script>

<template>
  <USelect
    v-model="model"
    :aria-invalid="invalid || undefined"
    class="w-full"
    :color="invalid ? 'error' : undefined"
    :highlight="invalid"
    :items="items"
    :placeholder="placeholder"
    :variant="variant"
  />
</template>
