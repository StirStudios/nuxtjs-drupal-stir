<script setup lang="ts">
import { useItemOrder } from '#stir/composables/useItemOrder'
import { resolveSpacingClasses } from '#stir/utils/spacingClasses'
import type { DrupalViewControlsSlotProps, DrupalViewProps } from '#stir/types'
import { useRevealMotionConfig } from '#stir/composables/useRevealMotionConfig'
import { useRevealMotionScope } from '#stir/composables/useRevealMotionScope'
import { useSlotsToolkit } from '#stir/composables/useSlotsToolkit'
import type { RenderedDrupalViewRow } from '#stir/composables/useDrupalViewRows'
import { useDrupalViewRenderedRows } from '#stir/composables/useDrupalViewRows'
import {
  shouldPersistDrupalViewScroll,
  useDrupalViewScrollRestore,
} from '#stir/composables/useDrupalViewScrollRestore'
import { drupalViewQueryNamespaceKey, drupalViewRowRevealKey } from '#stir/utils/drupalViewContext'
import {
  imageSlotKey,
  wrapGridSlot,
} from '#stir/utils/imageDelivery'

const props = defineProps<DrupalViewProps>()
const spacing = computed(() => resolveSpacingClasses(useAppConfig().stirTheme?.presentation?.spacing, props.spacingTop, props.spacingBottom))

const { renderCustomElements } = useStirDrupalCe()

defineSlots<{
  rows?(): unknown
  controls?(props: DrupalViewControlsSlotProps): unknown
  // Placeholders while results load, shaped like the site's own cards.
  skeleton?(): unknown
  grid?(props: {
    rows: RenderedDrupalViewRow[]
    renderCustomElements: typeof renderCustomElements
    getRowMotionProps: typeof getRowMotionProps
    /** @deprecated Always 0. Use DrupalViewRowReveal for row reveals. */
    revealMotionKey: typeof revealMotionKey.value
    handleViewClick: typeof handleViewClick
  }): unknown
}>()

const vueSlots = useSlots()
const tk = useSlotsToolkit(vueSlots)
const viewRoot = useTemplateRef<HTMLElement>('viewRoot')
const inheritedQueryNamespace = inject(drupalViewQueryNamespaceKey, undefined)
const parentImageSlot = inject(imageSlotKey, undefined)
const themeContainer = useAppConfig().stirTheme.media.image.container

// The View gets its own Reorder tab; each card's tab inside it offers it too.
const { itemOrderActions } = useItemOrder(() => props.itemOrder, () => props.paragraphId)

provide(imageSlotKey, computed(() => wrapGridSlot(parentImageSlot?.value, themeContainer, {
  container: props.container,
  grid: props.gridItems,
  width: props.width,
})))

const {
  isLoading,
  loadError,
  dynamicRows,
  dynamicNoResults,
  filterValues,
  sortValues,
  currentPage,
  effectivePager,
  normalizedFilters,
  primarySort,
  sortByOptions,
  sortOrderOptions,
  hasControls,
  activeFilters,
  pageLink,
  resolveInitialView,
  retryCurrentPage,
  onFilterChange,
  onSortChange,
  onPageChange,
  removeFilter,
  resetControls,
  resetFilters,
  resetSort,
} = useDrupalViewControls(props, inheritedQueryNamespace)

await resolveInitialView()

const trustedDynamicNoResults = computed(() =>
  trustedDrupalHtml(dynamicNoResults.value),
)
const controlsSlotProps = computed<DrupalViewControlsSlotProps>(() => ({
  filters: normalizedFilters.value,
  filterValues: filterValues.value,
  sort: primarySort.value,
  sortByOptions: sortByOptions.value,
  sortOrderOptions: sortOrderOptions.value,
  sortValues: sortValues.value,
  activeFilters: activeFilters.value,
  isLoading: isLoading.value,
  setFilter: onFilterChange,
  setSort: onSortChange,
  removeFilter,
  resetFilters,
  resetSort,
  resetControls,
}))
const controlsStatus = computed(() => {
  if (isLoading.value) return 'Loading results'
  if (loadError.value) return 'Unable to load results'
  if (dynamicRows.value === null) return ''

  return dynamicRows.value.length ? 'Results updated' : 'No results found'
})

function resolveSlotRows() {
  const rows = tk.slot('rows')

  return rows.map((vnode, index) => ({
    ...vnode,
    key: vnode.key ?? `slide-${index}`,
  }))
}

const {
  dynamicRenderedRows,
  getRenderedRows,
  getStaticRows,
  hasDynamicRows,
  hasRows,
} = useDrupalViewRenderedRows({
  dynamicRows,
  resolveSlotRows,
})

function getCarouselRows(): unknown[] {
  if (hasDynamicRows.value) {
    return dynamicRenderedRows.value.map((row) => renderCustomElements(row.node))
  }

  return getStaticRows({ teaser: false })
}

watch(
  () => hasDynamicRows.value && dynamicRenderedRows.value.length > 0,
  (value, oldValue) => {
    if (!value || oldValue) return

    restoreScrollPosition()
  },
)

const hasMultipleFilters = computed(() => normalizedFilters.value.length > 1)
const scrollRestoreEnabled = computed(() =>
  !props.carousel && shouldPersistDrupalViewScroll(effectivePager.value?.totalPages),
)
const { getRevealDelayMs, getRevealMotionProps, revealMotionKey } = useRevealMotionConfig()
const { effect, staggerIndex } = useRevealMotionScope(() => props.direction)
const { handleViewClick, restoreScrollPosition } = useDrupalViewScrollRestore(props, {
  currentPage,
  enabled: scrollRestoreEnabled,
  viewRoot,
})

const getRowMotionProps = (index: number) =>
  getRevealMotionProps(
    effect.value,
    getRevealDelayMs(staggerIndex.value)
    + getRevealDelayMs(index, { mode: 'dense' }),
  )

// Every row reveals through DrupalViewRowReveal: the layer's own rows below
// and a site's #grid slot alike.
let rowRevealCount = 0
let isShown = false

onMounted(() => { isShown = true })

provide(drupalViewRowRevealKey, {
  getRowMotionProps,
  isShown: () => isShown,
  register: () => { rowRevealCount += 1 },
})

// Slots may only be called while rendering, so the render records whether the
// grid had rows and the dev check reads that afterwards.
let gridHadRows = false
const showsSkeleton = () => isLoading.value && !hasRows()
const gridHasRows = () => (gridHadRows = Boolean(vueSlots.grid) && hasRows())

if (import.meta.dev) {
  onMounted(() => {
    if (gridHadRows && 'whileInView' in getRowMotionProps(0) && !rowRevealCount) {
      console.warn('[stir] This View\'s #grid slot renders no DrupalViewRowReveal, so its rows do not reveal with the page animation.')
    }
  })
}

</script>

<template>
  <!-- A site's own grid slot skips WrapGrid, so Drupal's spacing goes on the View itself. -->
  <section
    ref="viewRoot"
    :aria-busy="isLoading || undefined"
    :class="['scroll-mt-24', vueSlots.grid && spacing]"
    :data-display="displayId || undefined"
    :data-view="viewId || undefined"
  >
    <template v-if="hasControls && !carousel && vueSlots.controls">
      <slot name="controls" v-bind="controlsSlotProps" />
      <p class="sr-only" role="status">{{ controlsStatus }}</p>
    </template>
    <div v-else-if="hasControls && !carousel" class="mb-6 space-y-4">
      <div class="flex flex-wrap items-end gap-3">
        <div class="min-w-0 flex-1">
          <LazyDrupalViewsFilters
            :filters="normalizedFilters"
            :values="filterValues"
            @change="onFilterChange"
          />
        </div>

        <div class="flex items-end gap-3">
          <LazyDrupalViewsSort
            :sort-by-key="primarySort?.queryParamSortBy"
            :sort-by-label="primarySort?.label"
            :sort-by-options="sortByOptions"
            :sort-order-key="primarySort?.queryParamSortOrder"
            sort-order-label="Sort order"
            :sort-order-options="sortOrderOptions"
            :values="sortValues"
            @change="onSortChange"
          />

          <UButton
            v-if="hasMultipleFilters"
            class="h-10"
            color="neutral"
            icon="i-lucide-rotate-ccw"
            size="md"
            variant="outline"
            @click="resetControls"
          >
            Reset filters
          </UButton>
        </div>
      </div>
    </div>
    <LazyParagraphCarousel
      v-if="carousel"
      :id="`${viewId}-${displayId}`"
      :carousel-arrows="carouselArrows"
      :carousel-autoheight="carouselAutoheight"
      :carousel-autoscroll="carouselAutoscroll"
      :carousel-fade="carouselFade"
      :carousel-indicators="carouselIndicators"
      :carousel-interval="carouselInterval"
      :grid-items="gridItems"
      :items="getCarouselRows()"
      :spacing="spacing"
      :width="width"
    />

    <!-- Rows on screen stay until the next ones arrive; the skeleton is for a View with none. -->
    <slot v-else-if="showsSkeleton() && vueSlots.skeleton" name="skeleton" />

    <WrapGrid
    v-else-if="showsSkeleton()"
    :classes="rowsWrapper"
    :container="container"
    :grid-items="gridItems"
    :spacing="spacing"
    :width="width"
  >
    <div v-for="index in 6" :key="`skeleton-${index}`" class="item">
      <div class="space-y-4">
        <USkeleton class="aspect-[16/9] w-full rounded-lg" />
        <USkeleton class="h-5 w-10/12 rounded" />
        <USkeleton class="h-4 w-8/12 rounded" />
      </div>
    </div>
  </WrapGrid>

    <slot
    v-else-if="gridHasRows()"
    :get-row-motion-props="getRowMotionProps"
    :handle-view-click="handleViewClick"
    name="grid"
    :render-custom-elements="renderCustomElements"
    :reveal-motion-key="revealMotionKey"
    :rows="getRenderedRows({ teaser: false })"
  />

    <WrapGrid
    v-else-if="hasRows()"
    :classes="rowsWrapper"
    :container="container"
    :grid-items="gridItems"
    :spacing="spacing"
    :width="width"
  >
    <DrupalViewRowReveal
      v-for="(row, i) in getRenderedRows()"
      :key="row.key"
      class="item"
      :index="i"
      @click.capture="handleViewClick"
    >
      <component
        :is="row.type === 'dynamic' ? renderCustomElements(row.node) : row.node"
      />
    </DrupalViewRowReveal>
  </WrapGrid>

    <UEmpty
    v-else-if="loadError"
    description="Please try again."
    icon="i-lucide-alert-triangle"
    title="Unable to load results"
    variant="subtle"
  >
    <template #actions>
      <UButton color="neutral" variant="outline" @click="retryCurrentPage">
        Try again
      </UButton>
    </template>
  </UEmpty>

    <!-- A site's own grid brings its page margins and the View's title; without rows they come from here. -->
    <WrapGrid
    v-else
    :container="container || Boolean(vueSlots.grid)"
    :spacing="vueSlots.grid ? undefined : spacing"
    :width="width"
  >
      <h2 v-if="vueSlots.grid && title" class="mt-0 mb-8 text-start">{{ title }}</h2>
      <DrupalViewEmpty>
      <template v-if="trustedDynamicNoResults || activeFilters.length" #description>
        <span
          v-if="trustedDynamicNoResults"
          v-html="trustedDynamicNoResults"
        />
        <span v-else>Try changing filters or reset to defaults.</span>
      </template>

      <template #actions>
        <UButton
          v-if="hasMultipleFilters"
          color="neutral"
          variant="outline"
          @click="resetControls"
        >
          Reset filters
        </UButton>
      </template>
    </DrupalViewEmpty>
  </WrapGrid>

    <LazyDrupalViewsPagination
      v-if="effectivePager && !carousel && effectivePager.totalPages > 1"
      class="mt-8"
      :current="currentPage"
      :to="pageLink"
      :total-pages="effectivePager.totalPages"
      @update:current="onPageChange"
    />
    <LazyEditControls v-if="itemOrderActions.length" :actions="itemOrderActions" />
  </section>
</template>
