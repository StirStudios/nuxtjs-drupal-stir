<script setup lang="ts">
defineOptions({
  inheritAttrs: false,
})

// A custom block in any region, sent as its paragraphs: each paragraph keeps
// its own editors (text, headings, images, click to edit), and the block's
// tab opens the block itself. The block has its own element: the tab outlines
// the element around it, and without one that is the whole region.
defineProps<{
  id?: number | string
  uuid?: string
  parentUuid?: string
  editLink?: string
  title?: string
  type?: string
  created?: number | string
}>()

const slots = useSlots()
const slotNames = computed(() => Object.keys(slots))
</script>

<template>
  <div>
    <EditLink :id="id" :link="editLink" :parent-uuid="parentUuid" />
    <template v-for="slotName in slotNames" :key="slotName">
      <slot :name="slotName" />
    </template>
  </div>
</template>
