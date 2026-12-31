<script setup lang="ts">
import { slugify } from '#stir/utils/stringUtils'
import { useRevealMotionConfig } from '#stir/composables/useRevealMotionConfig'
import {
  provideRevealMotionScope,
  useRevealMotionScope,
} from '#stir/composables/useRevealMotionScope'
import { resolveBooleanProp } from '#stir/utils/nuxtUiProps'
import { imageSlotKey, wrapGridSlot } from '#stir/utils/imageDelivery'
import { resolveHeadingTag } from '#stir/utils/headingTag'
import { resolveAlignClasses, type AlignConfig, type GridConfig } from '#stir/utils/gridClasses'
import { resolvePresentationCard, resolvePresentationClasses } from '#stir/utils/presentationClasses'
import { resolveSpacingClasses } from '#stir/utils/spacingClasses'

defineOptions({
  inheritAttrs: false,
})

provideLeadMediaSection()

const props = defineProps<{
  id?: number | string
  uuid?: string
  parentUuid?: string
  region?: string

  layoutTag?: string
  layout?: string
  align?: AlignConfig
  container?: boolean
  card?: boolean

  label?: string
  header?: string
  headerTag?: string
  headerEdit?: unknown

  width?: string
  spacingTop?: string
  spacingBottom?: string
  gridClass?: GridConfig
  surface?: string
  presentationVariant?: string
  regionAlign?: Record<string, AlignConfig>
  reverseMobile?: boolean

  direction?: string
  animationScope?: 'children' | 'layout'
  animationStagger?: boolean
  editLink?: string
}>()

// Older payloads retain their existing section wrapper.
const layoutTag = computed(() => props.layoutTag === 'div' ? 'div' : 'section')
const headingTag = computed(() => resolveHeadingTag(props.headerTag))

const presentation = useAppConfig().stirTheme?.presentation
const spacing = computed(() => resolveSpacingClasses(presentation?.spacing, props.spacingTop, props.spacingBottom))
const presentationClasses = computed(() => resolvePresentationClasses(
  presentation,
  { surface: props.surface, variant: props.presentationVariant },
))
const classNames = computed(() => presentationClasses.value?.split(/\s+/) || [])
// A card surface, or the legacy Card field.
const isCard = computed(() =>
  Boolean(resolvePresentationCard(presentation, props.surface)) || resolveBooleanProp(props.card),
)
const isActionGroup = computed(() => classNames.value.includes('action-group'))

const vueSlots = useSlots()
const orderedSlots = computed(() => Object.entries(vueSlots))
const isGridLayout = computed(
  () => props.layout === 'grid' || props.layout?.startsWith('grid_col') === true,
)
const hasGridItems = computed(() => isGridLayout.value && Boolean(vueSlots.items))
const parentImageSlot = inject(imageSlotKey, undefined)
const themeContainer = useAppConfig().stirTheme.media.image.container
const fullSpanRegions = ['top', 'bottom']
// Side-by-side regions take the grid's columns in order (an 8fr/4fr template
// gives each its share); top and bottom span the grid.
const columnRegions = computed(() => orderedSlots.value
  .map(([name]) => name)
  .filter(name => name !== 'items' && !fullSpanRegions.includes(name)))
const imageSlotFor = (region?: string) => wrapGridSlot(parentImageSlot?.value, themeContainer, {
  container: props.container,
  grid: props.gridClass,
  region: region ? Math.max(columnRegions.value.indexOf(region), 0) : undefined,
  span: region ? fullSpanRegions.includes(region) : false,
  width: props.width,
})
const reversesTwoColumnMobileStack = computed(
  () => props.reverseMobile === true && props.layout?.startsWith('two_column') === true,
)
const mobileRegionOrderClass = (slotName: string) => {
  if (!reversesTwoColumnMobileStack.value) return ''

  return {
    top: 'order-0 lg:order-none',
    second: 'order-1 lg:order-none',
    first: 'order-2 lg:order-none',
    bottom: 'order-3 lg:order-none',
  }[slotName] ?? ''
}
const sectionId = computed(() => {
  if (props.label) return slugify(props.label)
  return `section-${props.id ?? 'unknown'}`
})
const animationScope = computed(() => props.animationScope || 'children')
const {
  effect: resolvedLayoutEffect,
  inheritedStagger,
  staggerIndex,
} =
  useRevealMotionScope(() => props.direction)
const { getRevealDelayMs, useRevealMotionProps } =
  useRevealMotionConfig()
const layoutMotionProps = useRevealMotionProps(
  () => animationScope.value === 'layout'
    ? resolvedLayoutEffect.value
    : undefined,
  () => getRevealDelayMs(staggerIndex.value),
)
const childRevealScope = provideRevealMotionScope(
  () => animationScope.value === 'children'
    ? resolvedLayoutEffect.value
    : undefined,
  {
    stagger: () =>
      inheritedStagger.value ||
      resolveBooleanProp(props.animationStagger),
  },
)
// The heading is the first visual child, so reserve the first stagger index
// before descendant components register themselves during setup.
const headerStaggerIndex = props.header?.trim() ? childRevealScope.takeIndex() : 0
const headerMotionProps = useRevealMotionProps(
  () => animationScope.value === 'children'
    ? resolvedLayoutEffect.value
    : undefined,
  () => getRevealDelayMs(headerStaggerIndex),
)

provide(imageSlotKey, computed(() => imageSlotFor()))
</script>

<template>
  <RevealMotionElement
    :id="sectionId"
    :key="`layout-${id}`"
    :as="layoutTag"
    :class="[presentationClasses || 'content', spacing]"
    :motion-props="layoutMotionProps"
  >
    <WrapGrid
      :align="align"
      :card="isCard"
      :container="container"
      :grid-items="gridClass"
      :width="width"
    >
      <RevealMotionElement
        v-if="header?.trim() || headerEdit"
        :as="headingTag"
        class="col-span-full"
        :motion-props="headerMotionProps"
      >
        <EditableText :edit-target="headerEdit" label="heading" :value="props.header" />
      </RevealMotionElement>

      <slot v-if="hasGridItems" name="items" />

      <template v-for="[slotName] in orderedSlots" :key="slotName">
        <div
          v-if="!hasGridItems || slotName !== 'items'"
          :class="[
            'region [&>:where(.prose,:has(.prose))+:where(.paragraph-button,.action-group)]:mt-[var(--stir-content-action-gap,1.5rem)]',
            // Buttons sharing a row all keep the gap below the text, so they line up.
            isActionGroup ? 'flex flex-row flex-wrap items-center gap-x-6 gap-y-3 [&>div]:w-auto [&>div]:max-w-full [&>:where(.prose,:has(.prose))~:where(.paragraph-button)]:mt-[var(--stir-content-action-gap,1.5rem)]' : 'flex-col',
            isActionGroup && classNames.includes('action-group--center') && 'justify-center',
            isActionGroup && classNames.includes('action-group--right') && 'justify-end',
            slotName,
            resolveAlignClasses(props.regionAlign?.[slotName]),
            mobileRegionOrderClass(slotName),
            ['top', 'bottom'].includes(slotName) ? 'col-span-full' : '',
          ]"
        >
          <ImageSlotProvider :image-slot="imageSlotFor(slotName)">
            <slot :name="slotName" />
          </ImageSlotProvider>
        </div>
      </template>
    </WrapGrid>
  </RevealMotionElement>
</template>
