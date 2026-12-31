<script setup lang="ts">
import { cloneVNode, type VNode } from 'vue'
import { resolveDrupalLink, type DrupalLink } from '#stir/utils/drupalLink'
import { normalizeMediaEditTarget } from '#stir/utils/mediaEditTarget'

const props = defineProps<{
  id?: number | string
  parentUuid?: string
  editLink?: string
  mediaMediaEdit?: unknown
  label?: string
  // Sent for editors; the label sits inside the slide's link, so it is
  // edited in the full form.
  labelEdit?: unknown
  link?: DrupalLink
  // Sent for editors: change the slide's link in place, from its own tab.
  linkEdit?: unknown
}>()

const slots = useSlots()
const linkData = computed(() => resolveDrupalLink(props.link))
const media = computed(() =>
  (slots.media?.() ?? []).map((node) =>
    cloneVNode(node as VNode, { link: undefined }),
  ),
)
const hasContent = computed(() => Boolean(props.label?.trim() || media.value.length))
// An image frame is a size container, so it has no width of its own and
// collapses in a flex row. Without a label it fills the slide; in a marquee,
// whose slides are as wide as their content, it falls back to 11rem. Beside a
// label it takes a fixed 4rem, so both show.
const itemClass = computed(() => [
  'flex items-center gap-3',
  props.label?.trim()
    ? '[&>.media]:w-16 [&>.media]:shrink-0'
    : '[&>.media]:w-full [&>.media]:[contain-intrinsic-inline-size:11rem]',
])
const ULink = resolveComponent('ULink')
// The slide's image is changed from its own tab, beside the link, never inside it.
const mediaEditTarget = computed(() => normalizeMediaEditTarget(props.mediaMediaEdit))
</script>

<template>
  <EditableLink v-if="hasContent" :edit-target="linkEdit">
  <component
    :is="linkData.url ? ULink : 'div'"
    v-bind="linkData.url ? {
      class: [itemClass, 'text-default no-underline'],
      rel: linkData.external ? 'noopener noreferrer' : undefined,
      target: linkData.external ? '_blank' : undefined,
      to: linkData.url,
    } : { class: itemClass }"
  >
    <component :is="node" v-for="(node, index) in media" :key="node.key ?? index" />
    <span v-if="label" class="whitespace-nowrap">{{ label }}</span>
  </component>
  </EditableLink>
  <EditLink v-if="mediaEditTarget" :id="id" :link="editLink" :media-edit="mediaEditTarget" :parent-uuid="parentUuid" />
</template>
