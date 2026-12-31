<script setup lang="ts">
import type { MediaLibraryItem } from '#stir/types'

// One square media tile, the same in the library and in the field's grid:
// the image, a ring when it is the chosen one, and a warning when an image has
// no alt text. Its caption goes in the default slot, any marker in `badge`.
defineProps<{
  item: MediaLibraryItem
  selected: boolean
  missingAlt: boolean
}>()
</script>

<template>
  <button class="group/tile block w-full text-start focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50" type="button">
    <span
      :class="[
        'bg-elevated relative flex aspect-square items-center justify-center overflow-hidden rounded-md ring-2 ring-offset-2 ring-offset-default transition group-hover/tile:ring-accented group-focus-visible/tile:ring-primary',
        selected ? 'ring-primary' : 'ring-transparent',
      ]"
    >
      <!-- The tile's own label names the image, so the picture adds nothing. -->
      <img v-if="item.thumb" alt="" class="size-full object-cover" decoding="async" draggable="false" loading="lazy" :src="item.thumb">
      <UIcon v-else class="text-muted size-8" name="i-lucide-file" />
      <slot name="badge" />
      <UBadge
        v-if="missingAlt"
        class="absolute start-1.5 top-1.5 shadow"
        color="warning"
        icon="i-lucide-triangle-alert"
        label="No alt text"
        size="sm"
        variant="solid"
      />
    </span>
    <slot />
  </button>
</template>
