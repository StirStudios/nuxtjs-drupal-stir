<script setup lang="ts">
import type { EditAction } from '#stir/types'
import { editActionId } from '../../utils/editActionFocus'

// The icon tab that opens an edit panel; the panel owns what a click does.
defineProps<{
  action: EditAction
}>()

const emit = defineEmits<{
  (e: 'open'): void
}>()
</script>

<template>
  <UTooltip :text="action.tooltip">
    <UButton
      :aria-label="action.ariaLabel"
      color="neutral"
      :data-edit-action="editActionId(action)"
      :icon="action.icon"
      :ui="{ base: action.buttonClass }"
      :variant="action.variant"
      @click.stop="emit('open')"
    >
      <span class="sr-only">{{ action.ariaLabel }}</span>
    </UButton>
  </UTooltip>
</template>
