<script setup lang="ts">
// One row of a sortable editor list: a drag handle for pointers and move
// buttons for the keyboard and touch (WCAG 2.5.7), around the row's content.
const props = defineProps<{
  label: string
  first: boolean
  last: boolean
}>()

const emit = defineEmits<{
  move: [direction: -1 | 1]
}>()

const up = useTemplateRef<{ $el: HTMLElement }>('up')
const down = useTemplateRef<{ $el: HTMLElement }>('down')

// Moving the row moves its element, which drops focus. Keep it on the button
// pressed, or on the other one once the row reaches that end of the list.
async function move(direction: -1 | 1): Promise<void> {
  emit('move', direction)
  await nextTick()

  const atEnd = direction < 0 ? props.first : props.last
  const button = (direction < 0) !== atEnd ? up.value : down.value

  button?.$el.focus()
}
</script>

<template>
  <li class="rounded-md border border-muted bg-default p-2 shadow-sm">
    <div class="flex items-center gap-2">
      <span
        aria-hidden="true"
        class="layout-drag-handle inline-flex size-8 shrink-0 cursor-grab touch-none items-center justify-center text-muted active:cursor-grabbing"
      >
        <UIcon class="size-4" name="i-lucide-grip-vertical" />
      </span>
      <div class="flex min-w-0 flex-1 items-center gap-2">
        <slot />
      </div>
      <UButton
        ref="up"
        :aria-label="`Move ${label} up`"
        color="neutral"
        :disabled="first"
        icon="i-lucide-arrow-up"
        size="xs"
        variant="ghost"
        @click="move(-1)"
      />
      <UButton
        ref="down"
        :aria-label="`Move ${label} down`"
        color="neutral"
        :disabled="last"
        icon="i-lucide-arrow-down"
        size="xs"
        variant="ghost"
        @click="move(1)"
      />
      <slot name="actions" />
    </div>
    <slot name="footer" />
  </li>
</template>
