<script setup lang="ts">
// One item of a sortable editor list: a drag handle for pointers and move
// buttons for the keyboard and touch (WCAG 2.5.7), around the item's content.
// A tile sits in a grid, so it drags by its whole face and moves sideways.
const props = defineProps<{
  label: string
  first: boolean
  last: boolean
  tile?: boolean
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
  <li v-if="tile" class="group">
    <div class="relative">
      <div class="layout-drag-handle cursor-grab active:cursor-grabbing">
        <slot />
      </div>
      <slot name="actions" />
      <!-- Always shown where there is no hover to reveal them. -->
      <div
        v-if="!(first && last)"
        class="absolute inset-x-1.5 bottom-1.5 flex justify-between transition-opacity pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:group-focus-within:opacity-100"
      >
        <UButton
          ref="up"
          :aria-label="`Move ${label} earlier`"
          class="shadow"
          color="neutral"
          :disabled="first"
          icon="i-lucide-chevron-left"
          size="xs"
          variant="solid"
          @click="move(-1)"
        />
        <UButton
          ref="down"
          :aria-label="`Move ${label} later`"
          class="shadow"
          color="neutral"
          :disabled="last"
          icon="i-lucide-chevron-right"
          size="xs"
          variant="solid"
          @click="move(1)"
        />
      </div>
    </div>
    <slot name="footer" />
  </li>
  <li v-else class="rounded-md border border-muted bg-default p-2 shadow-sm">
    <div class="flex items-center gap-2">
      <!-- Drag for pointers, arrows for the keyboard and touch (WCAG 2.5.7),
           both on the left where the eye starts. A lone row has nothing to move. -->
      <div v-if="!(first && last)" class="flex shrink-0 items-center">
        <span
          aria-hidden="true"
          class="layout-drag-handle inline-flex size-8 cursor-grab touch-none items-center justify-center text-muted active:cursor-grabbing"
        >
          <UIcon class="size-4" name="i-lucide-grip-vertical" />
        </span>
        <div class="flex flex-col">
          <UButton
            ref="up"
            :aria-label="`Move ${label} up`"
            color="neutral"
            :disabled="first"
            icon="i-lucide-chevron-up"
            size="xs"
            variant="ghost"
            @click="move(-1)"
          />
          <UButton
            ref="down"
            :aria-label="`Move ${label} down`"
            color="neutral"
            :disabled="last"
            icon="i-lucide-chevron-down"
            size="xs"
            variant="ghost"
            @click="move(1)"
          />
        </div>
      </div>
      <div class="flex min-w-0 flex-1 items-center gap-2">
        <slot />
      </div>
      <slot name="actions" />
    </div>
    <slot name="footer" />
  </li>
</template>
