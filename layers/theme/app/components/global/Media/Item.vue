<script setup lang="ts">
import type { Component, VNode } from 'vue'
import { defineComponent, h } from 'vue'
import type { SlotsToolkit } from '#stir/composables/useSlotsToolkit'
import type { EditAction, EditActionKey } from '#stir/types/EditControls'
import type { NormalizedDrupalMediaNodeProps } from '#stir/types'
import {
  drupalMediaComponentName,
  normalizeDrupalMediaType,
} from '../../../utils/drupalMediaTypes'
import { normalizeRevealEffect, useRevealMotionConfig } from '#stir/composables/useRevealMotionConfig'
import { useRevealMotionScope } from '#stir/composables/useRevealMotionScope'

type RevealMode = 'default' | 'gallery'

const props = defineProps<{
  node: VNode
  index: number
  deferLoad?: boolean
  // A likely LCP image: eager, no reveal, and high priority for the first.
  lead?: boolean
  direction?: string
  revealMode?: RevealMode
  mediaHeight?: string
  titleDisplay?: string
  overlay?: boolean
  roundedClass?: string
  wrapperClass?: unknown
  editActions?: EditAction[]
  tk: Pick<SlotsToolkit, 'propsOf'>
}>()

const emit = defineEmits<{
  (e: 'open', index: number): void
  (e: 'edit-action-select', key: EditActionKey): void
}>()

const theme = useAppConfig().stirTheme

const mediaProps = computed<NormalizedDrupalMediaNodeProps>(() => {
  const raw = props.tk.propsOf(props.node)
  const type = normalizeDrupalMediaType(raw.type)

  return {
    ...raw,
    type,
    ...(type === 'image' ? { mediaHeight: props.mediaHeight } : {}),
  }
})
const loadingProps = computed(() => {
  if (props.lead) {
    return { loading: 'eager' as const, fetchpriority: props.index === 0 ? 'high' as const : 'auto' as const }
  }

  return props.deferLoad === true ? { deferSource: true } : {}
})
const overlayImageProps = computed(() => {
  const { imageClass, ...rest } = mediaProps.value

  return { ...rest, ...loadingProps.value, mediaHeight: props.mediaHeight }
})
const renderedMediaProps = computed(() => ({ ...mediaProps.value, ...loadingProps.value }))
const visibleTitle = computed(() =>
  ['below', 'over'].includes(props.titleDisplay || '')
  && ['image', 'video'].includes(mediaProps.value.type)
  && typeof mediaProps.value.title === 'string'
    ? mediaProps.value.title.trim()
    : '',
)
// Names each trigger after its media, so a gallery's buttons can be told apart.
const triggerLabel = computed(() => {
  const base = isVideo.value ? 'Open video modal' : 'Open media modal'
  const { title, alt } = mediaProps.value as { title?: unknown, alt?: unknown }
  const name = [title, alt].find(value => typeof value === 'string' && value.trim())

  return name ? `${base}: ${String(name).trim()}` : base
})
// Keep captions clear of inline video playback controls.
const TitleFrame = defineComponent({
  setup(_, { slots }) {
    return () => visibleTitle.value
      ? h('figure', { class: ['media-titled relative m-0 min-w-0', titleOverPreview.value && 'overflow-hidden', props.roundedClass || theme.media.rounded] }, slots.default?.())
      : slots.default?.()
  },
})

const titleOverPreview = computed(() => props.titleDisplay === 'over'
  && (mediaProps.value.type === 'image' || props.overlay))

const isVideo = computed(() => mediaProps.value.type === 'video')
const isDocument = computed(() => mediaProps.value.type === 'document')
const isAudio = computed(() => mediaProps.value.type === 'audio')

const openOverlay = () => {
  if (isDocument.value || isAudio.value) return
  emit('open', props.index)
}

const handleEditActionSelect = (key: EditActionKey) => {
  emit('edit-action-select', key)
}

const mediaComponent = computed(
  () => resolveComponent(drupalMediaComponentName(mediaProps.value.type)) as Component,
)

const { getRevealMotionProps, getRevealDelayMs } =
  useRevealMotionConfig()
const { effect, isInherited, staggerIndex } = useRevealMotionScope(() => props.direction)
// A gallery reveals on scroll unless its own paragraph says otherwise. A page
// with no Animation, or one turned off, still gets it: galleries faded in
// before this setting existed, through the image load fade.
const revealEffect = computed(() => {
  if (!isInherited.value || props.revealMode !== 'gallery' || normalizeRevealEffect(effect.value)) {
    return effect.value
  }

  return theme.media.galleryReveal || undefined
})

const resolvedDelayMs = computed(() =>
  getRevealDelayMs(staggerIndex.value)
  + (props.revealMode === 'gallery'
    ? getRevealDelayMs(props.index, { mode: 'dense' })
    : getRevealDelayMs(props.index)),
)

const revealMotionProps = computed(() =>
  getRevealMotionProps(revealEffect.value, resolvedDelayMs.value),
)

const visualRoundedClass = computed(() =>
  isDocument.value || isAudio.value ? undefined : props.roundedClass,
)

const shouldAnimate = computed(() =>
  !props.lead && Boolean((revealMotionProps.value as Record<string, unknown>)?.whileInView),
)
</script>

<template>
  <TitleFrame>
  <component
    :is="mediaComponent"
    v-if="(!overlay || isDocument || isAudio) && !shouldAnimate"
    v-bind="renderedMediaProps"
    :edit-actions="editActions"
    :rounded-class="visualRoundedClass"
    :wrapper-class="wrapperClass"
    @edit-action-select="handleEditActionSelect"
  />

  <RevealMotion
    v-else-if="!overlay || isDocument || isAudio"
    :key="`media-${props.index}`"
    v-bind="revealMotionProps"
  >
    <component
      :is="mediaComponent"
      v-bind="renderedMediaProps"
      :edit-actions="editActions"
      :rounded-class="visualRoundedClass"
      :wrapper-class="wrapperClass"
      @edit-action-select="handleEditActionSelect"
    />
  </RevealMotion>

  <RevealMotion
    v-else
    :key="`media-overlay-${props.index}`"
    as-child
    v-bind="shouldAnimate ? revealMotionProps : undefined"
  >
    <MediaImage
      v-bind="{ ...overlayImageProps, link: undefined, hideCredit: isVideo }"
      :edit-actions="editActions"
      :image-class="[
        theme.media.transitions.slow,
        theme.media.effects.scale,
        'group-focus-within:scale-105',
      ]"
      :is-hero="false"
      :no-wrapper="false"
      :rounded-class="visualRoundedClass"
      :wrapper-class="wrapperClass"
      @edit-action-select="handleEditActionSelect"
    >
      <template #overlay>
        <span
          v-if="isVideo && mediaProps.credit"
          :class="[
            'absolute bottom-0 left-0 w-full bg-black/40 px-2 py-1 text-center text-xs font-bold text-white opacity-0 transition-opacity group-hover:opacity-100',
            'group-focus-within:opacity-100',
            theme.media.transitions.fast,
          ]"
        >
          {{ mediaProps.credit }}
        </span>

        <button
          :aria-label="triggerLabel"
          class="absolute inset-0 z-20 grid cursor-pointer place-items-center focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
          type="button"
          @click="openOverlay"
        >
          <MediaPlayIndicator v-if="isVideo" :corner="Boolean(visibleTitle && titleOverPreview)" />
        </button>
      </template>
    </MediaImage>
  </RevealMotion>
    <figcaption v-if="visibleTitle" class="media-item-title [overflow-wrap:anywhere]" :class="[isVideo && titleOverPreview && 'pe-14', titleOverPreview ? 'media-item-title--over absolute start-0 bottom-0 z-10 m-0 w-full max-w-full px-5 pt-16 pb-5 text-start font-sans text-sm leading-5 font-semibold tracking-[0.12em] text-white uppercase italic bg-linear-to-t from-black/90 via-black/70 via-40% to-transparent rounded-none pointer-events-none' : 'mt-3']">{{ visibleTitle }}</figcaption>
  </TitleFrame>
</template>
