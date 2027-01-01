<script setup lang="ts">
// One square tile, the same wherever editors pick or order things: the media
// library, a field's images and a list's items. It shows the picture, a ring
// when it is the chosen one, and a warning mark when an image has no alt text.
// Without a picture it shows a file icon, or the item's name where the name
// is all there is (a list of text-only items). Its caption goes in the
// default slot, any marker in `badge`. Where clicking does nothing, as in a
// list being ordered, it is a plain `div`, not a button.
withDefaults(defineProps<{
  item: { thumb?: string, name?: string }
  selected?: boolean
  missingAlt?: boolean
  fallback?: 'icon' | 'name'
  tag?: 'button' | 'div'
}>(), {
  selected: false,
  missingAlt: false,
  fallback: 'icon',
  tag: 'button',
})
</script>

<template>
  <component
    :is="tag"
    class="group/tile block w-full text-start focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
    :type="tag === 'button' ? 'button' : undefined"
  >
    <span
      :class="[
        'bg-elevated relative flex aspect-square items-center justify-center overflow-hidden rounded-md ring-2 ring-offset-2 ring-offset-default transition group-hover/tile:ring-accented group-focus-visible/tile:ring-primary',
        selected ? 'ring-primary' : 'ring-transparent',
      ]"
    >
      <!-- The tile's own label names the item, so the picture adds nothing. -->
      <img v-if="item.thumb" alt="" class="size-full object-cover" decoding="async" draggable="false" loading="lazy" :src="item.thumb">
      <span v-else-if="fallback === 'name' && item.name" class="line-clamp-4 p-2 text-center text-xs font-medium text-highlighted">{{ item.name }}</span>
      <UIcon v-else class="text-muted size-8" name="i-lucide-file" />
      <slot name="badge" />
      <!-- A small mark in the one free corner: the item's controls sit top
           right and its move buttons along the bottom. It names itself to
           screen readers and, on hover, to everyone. -->
      <span
        v-if="missingAlt"
        class="bg-warning absolute start-1.5 top-1.5 flex size-6 items-center justify-center rounded-full shadow ring-2 ring-white"
        title="No alt text"
      >
        <!-- Dark on the warning colour in both schemes: white fails contrast. -->
        <UIcon aria-hidden="true" class="size-3.5 text-(--admin-z-950)" name="i-lucide-triangle-alert" />
        <span class="sr-only">No alt text</span>
      </span>
    </span>
    <slot />
  </component>
</template>
