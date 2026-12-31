<script setup lang="ts">
import type { EditAction, EditActionKey } from '#stir/types/EditControls'
import { adminUiProps, adminUiTheme } from '../../utils/adminUiTheme'

useAdminUiStyles()

const props = defineProps<{
  actions: EditAction[]
  containerClass?: string | string[]
  renderAsButtons?: boolean
}>()

const router = useRouter()

// The controls stay in the block's markup, for keyboard order, but float
// above the page: they never cover the block's text, and a section that
// clips overflow cannot hide them. The block itself gets no wrapper or class.
const root = useTemplateRef<{ $el: HTMLElement }>('root')
const anchor = shallowRef<HTMLElement | null>(null)
const hover = shallowRef<ReturnType<typeof useEditHover> | null>(null)
const size = shallowRef({ width: 0, height: 0 })
const GAP = 6
const EDGE = 8

onMounted(() => {
  const el = root.value?.$el

  anchor.value = el?.parentElement ?? null
  if (anchor.value) anchor.value.dataset.stirEditable = ''
  hover.value = useEditHover()
  if (el) size.value = { width: el.offsetWidth, height: el.offsetHeight }
})

onBeforeUnmount(() => {
  if (anchor.value) delete anchor.value.dataset.stirEditable
})

const isActive = computed(() =>
  Boolean(anchor.value) && hover.value?.active.value === anchor.value,
)
const activeRect = computed(() =>
  isActive.value ? hover.value?.rect.value ?? null : null,
)

// Above the block's top-right corner, or just inside it (or below, where the
// block asks) when there is no room above; kept on screen sideways. Once the
// block lets go the tab keeps its last place, so it and any closing panel fade
// out where they were.
let lastPosition: { top: string, left: string } | undefined

// The top edge the tab must stay below: the screen, or the scrolling panel
// (a drawer or dialog) the block sits in, so the tab never covers the panel's
// own header and Close button.
function scrollerOf(element: HTMLElement | null): HTMLElement | null {
  for (let node = element?.parentElement; node; node = node.parentElement) {
    // A drawer's body counts even when its content fits without scrolling.
    if (/(auto|scroll)/.test(getComputedStyle(node).overflowY)) return node
  }
  return null
}
const scroller = computed(() => isActive.value ? scrollerOf(anchor.value ?? null) : null)

// Outside the site header and any panel, the tab also stays below the
// header's resting height (`--ui-header-height`), shown or hidden by scroll
// alike: crossing the header to reach the tab would make the header active.
function headerCeiling(): number {
  if (scroller.value || anchor.value?.closest('[data-stir-site-header]')) return 0
  const height = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui-header-height'))

  return Number.isFinite(height) ? height + EDGE : 0
}

// A transformed ancestor, such as an opening modal, becomes the box `fixed`
// is measured from, so screen coordinates are shifted by its corner there.
function fixedContainerOf(element: HTMLElement | null): DOMRect | null {
  for (let node = element?.parentElement; node && node !== document.body; node = node.parentElement) {
    const style = getComputedStyle(node)
    const set = (value: string) => Boolean(value) && value !== 'none'

    if (set(style.transform) || set(style.translate) || set(style.scale)
      || set(style.filter) || set(style.perspective)
      || /paint|layout|strict|content/.test(style.contain)
      || /transform|translate|scale|filter|perspective/.test(style.willChange)) {
      return node.getBoundingClientRect()
    }
  }
  return null
}
const fixedContainer = computed(() => activeRect.value ? fixedContainerOf(anchor.value ?? null) : null)

const position = computed(() => {
  const rect = activeRect.value

  if (!rect) return lastPosition

  const box = fixedContainer.value
  const ceiling = Math.max(EDGE, (scroller.value?.getBoundingClientRect().top ?? 0) + EDGE, (box?.top ?? 0) + EDGE, box ? 0 : headerCeiling())
  const above = rect.top - size.value.height - GAP
  // A block that asks for it (`data-stir-edit-below`, such as the header
  // bar, whose own buttons fill its corners) gets the tab just below. A block
  // taller than the screen keeps its tab at the top of the screen while any
  // of it shows, never past its own bottom edge.
  const below = anchor.value?.hasAttribute('data-stir-edit-below') === true
  const top = above >= ceiling
    ? above
    : below
      ? rect.bottom + GAP
      : Math.min(Math.max(rect.top + GAP, ceiling), rect.bottom - size.value.height - GAP)
  const left = Math.min(
    Math.max(rect.right - size.value.width, (box?.left ?? 0) + EDGE),
    Math.min(window.innerWidth, box?.right ?? Infinity) - size.value.width - EDGE,
  )

  lastPosition = { top: `${top - (box?.top ?? 0)}px`, left: `${left - (box?.left ?? 0)}px` }

  return lastPosition
})

const outline = computed(() => {
  const rect = activeRect.value

  if (!rect) return undefined

  const box = fixedContainer.value

  return {
    top: `${rect.top - (box?.top ?? 0) - 4}px`,
    left: `${rect.left - (box?.left ?? 0) - 4}px`,
    width: `${rect.width + 8}px`,
    height: `${rect.height + 8}px`,
  }
})

const emit = defineEmits<{
  (e: 'select', key: EditActionKey): void
}>()

const rendersActionAsButton = (action: EditAction) =>
  props.renderAsButtons === true || action.navigateInPlace === true

const openActionInBrowser = (action: EditAction) => {
  if (!action.to || !import.meta.client) return

  if (action.target === '_blank') {
    window.open(action.to, '_blank', 'noopener,noreferrer')
    return
  }

  if (/^[a-z][a-z\d+.-]*:/.test(action.to)) {
    window.location.assign(action.to)
    return
  }

  void router.push(action.to)
}

const handleActionClick = (action: EditAction) => {
  if (action.to && rendersActionAsButton(action)) {
    openActionInBrowser(action)
  }

  emit('select', action.key)
}
</script>

<template>
  <UTheme :props="adminUiProps" :ui="adminUiTheme">
    <UFieldGroup
      ref="root"
      :class="[
        'admin-ui admin-ui-scope admin-ui-controls fixed z-100 rounded-md shadow-lg transition-opacity',
        isActive && 'admin-ui-controls-active',
        props.containerClass,
      ]"
      data-admin-ui-controls
      size="xs"
      :style="position"
      @click.stop
      @keydown.stop
      @pointerdown.stop
    >
      <template v-for="action in actions" :key="action.key">
        <LazyEditPresentation
          v-if="action.key === 'presentation' || action.key === 'layout'"
          :action="action"
        />
        <LazyEditItemOrder
          v-else-if="action.key === 'order'"
          :action="action"
        />
        <LazyEditMedia
          v-else-if="action.key === 'media' && action.mediaEdit"
          :action="action"
          :target="action.mediaEdit"
        />
        <UTooltip
          v-else
          :text="action.tooltip"
        >
          <UButton
            :aria-label="action.ariaLabel"
            color="neutral"
            :disabled="action.disabled"
            :icon="action.icon"
            :rel="rendersActionAsButton(action) ? undefined : action.rel"
            :target="rendersActionAsButton(action) ? undefined : action.target"
            :to="rendersActionAsButton(action) ? undefined : action.to"
            :ui="{ base: action.buttonClass }"
            :variant="action.variant"
            @click="handleActionClick(action)"
          >
            <span class="sr-only">{{ action.ariaLabel }}</span>
          </UButton>
        </UTooltip>
      </template>
    </UFieldGroup>
    <!-- Beside the tab rather than at the end of the body, so it stacks with
         the page and the dock inside the app root. -->
    <div
      v-if="outline"
      aria-hidden="true"
      :class="['admin-ui-scope admin-ui-outline', hover?.editing.value && 'admin-ui-outline-editing']"
      :style="outline"
    />
  </UTheme>
</template>
