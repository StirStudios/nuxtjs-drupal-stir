<script setup lang="ts">
import { useItemOrder } from '#stir/composables/useItemOrder'
import { normalizeMediaEditTarget } from '#stir/utils/mediaEditTarget'
import type { VNode } from 'vue'
import {
  useIntersectionObserver,
  usePreferredReducedMotion,
} from '@vueuse/core'
import {
  resolveCarouselArrowButton,
} from '#stir/utils/nuxtUiProps'
import {
  imageSlotKey,
  leadImageKey,
  viewportImageLoadingKey,
  wrapGridSlot,
} from '#stir/utils/imageDelivery'
import { useRevealMotionConfig } from '#stir/composables/useRevealMotionConfig'
import {
  provideRevealMotionScope,
  useRevealMotionScope,
} from '#stir/composables/useRevealMotionScope'
import { useLeadMedia } from '#stir/composables/useLeadMedia'
import { resolveGridClasses, resolveWidthClasses, type GridConfig } from '#stir/utils/gridClasses'

const props = withDefaults(defineProps<{
  id?: number | string
  uuid?: string
  parentUuid?: string
  region?: string

  items?: unknown[]
  presentation?: 'carousel' | 'marquee' | string

  gridItems?: GridConfig
  width?: string

  direction?: string
  header?: string

  carouselIndicators?: boolean
  carouselArrows?: boolean
  carouselFade?: boolean
  carouselAutoscroll?: boolean
  carouselAutoheight?: boolean
  carouselInterval?: number

  marqueeDuration?: number
  marqueeOrientation?: 'horizontal' | 'vertical'
  marqueeOverlay?: boolean
  marqueePauseOnHover?: boolean
  marqueeReverse?: boolean

  editLink?: string
  itemOrder?: boolean
  mediaMediaEdit?: unknown
}>(), {
  carouselInterval: undefined,
  direction: undefined,
  editLink: undefined,
  gridItems: undefined,
  header: undefined,
  id: undefined,
  items: undefined,
  marqueeDuration: undefined,
  marqueeOrientation: undefined,
  marqueePauseOnHover: true,
  mediaMediaEdit: undefined,
  parentUuid: undefined,
  presentation: undefined,
  region: undefined,
  uuid: undefined,
  width: undefined,
})

// Drupal's item_order: the tab offers "Reorder items" for the child items.
useItemOrder(() => props.itemOrder, () => props.id)
// A carousel of images straight from its own media field gets the images tab.
// One built from slides shows the slides instead, so each slide has its own.
const mediaEditTarget = computed(() =>
  (slots.items?.() ?? []).length || (props.items?.length ?? 0) > 0
    ? null
    : normalizeMediaEditTarget(props.mediaMediaEdit))

const theme = useAppConfig().stirTheme
const slots = useSlots()
const mounted = ref(false)
const carouselRoot = useTemplateRef<HTMLElement>('carouselRoot')

type MotionController = { play: () => void, stop: () => void }

type CarouselController = {
  emblaApi?: {
    plugins: () => {
      autoplay?: MotionController
      autoScroll?: MotionController
    }
    scrollSnapList: () => number[]
    on: (event: 'reInit', callback: () => void) => void
    off: (event: 'reInit', callback: () => void) => void
  }
}

const carousel = useTemplateRef<CarouselController>('carousel')
const preferredMotion = usePreferredReducedMotion()
const carouselIsVisible = ref(false)
const userPaused = ref(false)
const hovered = ref(false)
const contentId = useId()
// The server cannot know the motion preference, so the control renders until
// the carousel mounts; otherwise hydration finds a button it did not expect.
const showMotionControl = computed(() => slides.value.length > 1
  && !(mounted.value && preferredMotion.value === 'reduce'))
const motionPaused = computed(() => userPaused.value || hovered.value
  || preferredMotion.value === 'reduce' || !carouselIsVisible.value)
const parentImageSlot = inject(imageSlotKey, undefined)
const widthClasses = computed(() => resolveWidthClasses(props.width, undefined))
const carouselItemClasses = computed(() => resolveGridClasses(props.gridItems, 'carousel'))
const { getRevealDelayMs, useRevealMotionProps } =
  useRevealMotionConfig()
const { effect, staggerIndex } = useRevealMotionScope(() => props.direction)
const carouselMotionProps = useRevealMotionProps(
  effect,
  () => getRevealDelayMs(staggerIndex.value),
)

// Each slide is one of the slides shown per view, inside the Width cap.
provide(imageSlotKey, computed(() => wrapGridSlot(parentImageSlot?.value, theme.media.image.container, {
  grid: props.gridItems,
  width: props.width,
})))
// Source hero hints do not describe a slide's current viewport position.
provide(viewportImageLoadingKey, true)
// The first slide of the page's first media paragraph is the likely LCP.
const isLead = useLeadMedia(props.uuid ?? props.id)
let leadClaimed = false

provide(leadImageKey, () => {
  if (!isLead || leadClaimed) return false
  leadClaimed = true
  return true
})
// The carousel enters as one unit; its media slides should not double animate.
provideRevealMotionScope(() => undefined)

onMounted(() => {
  mounted.value = true

  const peers = [...document.querySelectorAll<HTMLElement>('[data-stir-carousel-label]')]
    .filter(el => el.dataset.stirCarouselLabel === baseLabel.value)
  const index = carouselRoot.value ? peers.indexOf(carouselRoot.value) : -1

  if (peers.length > 1 && index >= 0) {
    labelOrder.value = index + 1
  }

  if (!intersectionObserverSupported.value) {
    carouselIsVisible.value = true
    syncAutoplay()
  }
})

const slides = computed(() => {
  const orderedItems = slots.items?.() ?? []
  const slotItems = orderedItems.length ? orderedItems : (slots.media?.() ?? [])
  const raw: unknown[] = (props.items?.length ?? 0) > 0 ? (props.items ?? []) : slotItems

  return raw.map((vnode, i) => {
    const typedNode = vnode as VNode

    return {
      vnode: typedNode,
      key: typedNode.key ?? i,
    }
  })
})

const isMarquee = computed(() => props.presentation === 'marquee')
// The padding makes room for the dot indicators, so a carousel without them
// (and a marquee, which has none) takes no bottom padding.
const indicatorPadding = computed(() =>
  !isMarquee.value && props.carouselIndicators ? theme.carousel.padding : '',
)
const marqueeStyle = computed(() => props.marqueeDuration
  ? { '--duration': `${Math.max(1, props.marqueeDuration)}s` }
  : undefined)

const interval = computed(() => props.carouselInterval ?? 5000)
const autoScrollSpeed = computed(() => {
  const minInterval = 1000
  const maxInterval = 10000
  const minSpeed = 1
  const maxSpeed = 10
  const clamped = Math.max(minInterval, Math.min(interval.value, maxInterval))
  const ratio = (maxInterval - clamped) / (maxInterval - minInterval)
  const speed = minSpeed + ratio * (maxSpeed - minSpeed)

  return +speed.toFixed(2)
})

const autoScrollOptions = computed(() =>
  slides.value.length > 1
  && props.carouselAutoscroll
  && preferredMotion.value !== 'reduce'
    ? {
        speed: autoScrollSpeed.value,
        startDelay: 0,
        playOnInit: false,
        stopOnMouseEnter: false,
        stopOnFocusIn: false,
        stopOnInteraction: true,
      }
    : false,
)

const autoplayOptions = computed(() =>
  slides.value.length > 1
  && !props.carouselAutoscroll
  && preferredMotion.value !== 'reduce'
    ? {
        delay: interval.value,
        playOnInit: false,
        stopOnMouseEnter: false,
        stopOnFocusIn: false,
        stopOnInteraction: true,
      }
    : false,
)

const prevButton = computed(() =>
  resolveCarouselArrowButton(theme.carousel.arrows?.prev),
)
const nextButton = computed(() =>
  resolveCarouselArrowButton(theme.carousel.arrows?.next),
)
const baseLabel = computed(() => props.header?.trim()
  || (props.carouselFade && !isMarquee.value ? 'Slideshow' : 'Carousel'))
// Numbered after mount by page order so several unnamed carousels stay distinct.
const labelOrder = ref<number>()
const label = computed(() =>
  labelOrder.value ? `${baseLabel.value} ${labelOrder.value}` : baseLabel.value,
)
const motionName = computed(() =>
  props.carouselFade && !isMarquee.value ? 'slideshow' : 'automatic scrolling',
)

function syncAutoplay() {
  const emblaApi = carousel.value?.emblaApi
  const plugins = emblaApi?.plugins()
  const activePlugin = props.carouselAutoscroll ? plugins?.autoScroll : plugins?.autoplay
  // When every slide fits on screen there is one stop: Embla's autoplay then
  // skips its setup and throws if played, which removed the carousel. The
  // count changes with the screen width, so it is read each time.
  const canMove = (emblaApi?.scrollSnapList().length ?? 0) > 1

  if (!mounted.value || !canMove || motionPaused.value) {
    activePlugin?.stop()
  } else {
    activePlugin?.play()
  }
}

const { isSupported: intersectionObserverSupported } = useIntersectionObserver(
  carouselRoot,
  ([entry]) => {
    carouselIsVisible.value = Boolean(entry?.isIntersecting)
    syncAutoplay()
  },
  { threshold: 0.1 },
)

watch([carousel, motionPaused, interval, () => props.carouselAutoscroll], syncAutoplay, { flush: 'post' })

// A resize can add or remove scroll stops, so check again after Embla re-fits.
watch(() => carousel.value?.emblaApi, (emblaApi, _, onCleanup) => {
  if (!emblaApi) return
  emblaApi.on('reInit', syncAutoplay)
  onCleanup(() => emblaApi.off('reInit', syncAutoplay))
})

function restoreFadeViewportPosition() {
  if (!props.carouselFade) return

  const viewport = carouselRoot.value?.querySelector<HTMLElement>(
    '[data-slot="viewport"]',
  )

  if (!viewport) return

  const resetScrollPosition = () => {
    if (viewport.scrollLeft) {
      viewport.scrollLeft = 0
    }
  }

  resetScrollPosition()
  requestAnimationFrame(resetScrollPosition)
}

function releasePointerArrowFocus(event: PointerEvent) {
  const target = event.target

  if (!(target instanceof Element)) return

  target
    .closest<HTMLElement>('[data-slot="prev"], [data-slot="next"]')
    ?.blur()
}
</script>

<template>
  <RevealMotionElement
    :key="`carousel-${id}`"
    class="relative z-10"
    :class="[indicatorPadding, widthClasses]"
    :motion-props="carouselMotionProps"
    @focusin.capture="restoreFadeViewportPosition"
    @pointerup.capture="releasePointerArrowFocus"
  >
    <EditLink :id="id" :link="editLink" :media-edit="mediaEditTarget" :parent-uuid="parentUuid" />
    <div ref="carouselRoot" :data-stir-carousel-label="baseLabel">
      <UButton
        v-if="showMotionControl"
        :aria-controls="mounted ? contentId : undefined"
        class="sr-only focus:not-sr-only focus:absolute focus:z-20"
        color="neutral"
        :disabled="!mounted"
        :icon="userPaused ? 'i-lucide-play' : 'i-lucide-pause'"
        :label="`${userPaused ? 'Start' : 'Pause'} ${motionName}`"
        variant="outline"
        @click="userPaused = !userPaused"
      />

      <div
        :id="contentId"
        @focusin="userPaused = true"
        @mouseenter="hovered = !isMarquee || marqueePauseOnHover"
        @mouseleave="hovered = false"
        @pointerdown="userPaused = true"
      >
        <UMarquee
          v-if="isMarquee && slides.length"
          :aria-label="label"
          class="stir-marquee"
          :class="{ 'stir-marquee-paused': motionPaused }"
          :orientation="marqueeOrientation ?? 'horizontal'"
          :overlay="marqueeOverlay ?? false"
          :pause-on-hover="marqueePauseOnHover"
          :repeat="theme.carousel.marqueeRepeat[marqueeOrientation ?? 'horizontal']"
          :reverse="marqueeReverse ?? false"
          :style="marqueeStyle"
        >
          <div v-for="item in slides" :key="item.key">
            <component :is="item.vnode" />
          </div>
        </UMarquee>

        <UCarousel
          v-else-if="slides.length"
          ref="carousel"
          v-slot="{ item }"
          :aria-label="label"
          :arrows="mounted ? carouselArrows : false"
          :auto-height="carouselAutoheight"
          :auto-scroll="autoScrollOptions"
          :autoplay="autoplayOptions"
          :dots="carouselIndicators"
          :fade="carouselFade"
          :items="slides"
          loop
          :next="nextButton"
          :next-icon="theme.carousel.arrows?.nextIcon"
          :prev="prevButton"
          :prev-icon="theme.carousel.arrows?.prevIcon"
          :ui="{
            root: [
              'stir-carousel rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary',
              theme.carousel.root,
            ],
            container: 'items-center transition-[height]',
            item: carouselItemClasses,
          }"
        >
          <component :is="item.vnode" :key="item.key" />
        </UCarousel>
      </div>
    </div>
  </RevealMotionElement>
</template>

<style>
/* An inline editor open in a slide grows it, but auto-height only measures on
   slide change and the viewport clips. While editing, let the slide set the
   height and show what overflows below; the sides stay clipped. */
.stir-carousel:has(.admin-ui-panel) {
  [data-slot='viewport'] {
    overflow-x: clip;
    overflow-y: visible;
  }

  [data-slot='container'] {
    height: auto !important;
  }
}

.stir-marquee-paused [data-slot='content'] {
  animation-play-state: paused !important;
}

@media (min-width: 48rem) {
  .stir-carousel:hover [data-slot='prev'],
  .stir-carousel:hover [data-slot='next'],
  .stir-carousel:has(:focus-visible) [data-slot='prev'],
  .stir-carousel:has(:focus-visible) [data-slot='next'] {
    opacity: 1;
  }
}
</style>
