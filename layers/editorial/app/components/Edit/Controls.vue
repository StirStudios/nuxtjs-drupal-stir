<script setup lang="ts">
import type { EditAction, EditActionKey } from '#stir/types/EditControls'
import { Fragment, getCurrentInstance, type ComponentInternalInstance } from 'vue'
import { adminUiProps, adminUiTheme } from '../../utils/adminUiTheme'
import { registerEditBlock, type EditBlock } from '../../composables/useEditHover'

useAdminUiStyles()

const props = defineProps<{
  actions: EditAction[]
  containerClass?: string | string[]
  renderAsButtons?: boolean
}>()

const router = useRouter()

// The controls stay in the block's markup, for keyboard order, but the
// browser draws them, and the outline, above the page at the block's place
// (CSS anchor positioning): they never cover the block's text, a section that
// clips overflow cannot hide them, and they follow the block as it scrolls or
// moves with no measuring here. The block gets no wrapper or class.
const root = useTemplateRef<{ $el: HTMLElement }>('root')
const block = shallowRef<EditBlock | null>(null)
const hover = shallowRef<ReturnType<typeof useEditHover> | null>(null)
const instance = getCurrentInstance()
const uid = useId().replace(/[^\w-]/g, '_')
// The block's first and last elements; a block of one element is both.
const first = `--stir-edit-${uid}-a`
const last = `--stir-edit-${uid}-z`
// A block that asks (`data-stir-edit-below`, such as the header bar, whose
// own buttons fill its corners) gets its tab just below it.
const below = shallowRef(false)
let release: (() => void) | undefined

function addAnchor(element: HTMLElement, name: string): () => void {
  const names = () => element.style.getPropertyValue('anchor-name').split(',').map(n => n.trim()).filter(Boolean)

  element.style.setProperty('anchor-name', [...names(), name].join(', '))
  return () => {
    const rest = names().filter(n => n !== name)

    if (rest.length) element.style.setProperty('anchor-name', rest.join(', '))
    else element.style.removeProperty('anchor-name')
  }
}

// The elements a fragment renders between its start and end markers, less
// the tab and its outline; null when one of them holds the tab, which then
// belongs to the element it sits in.
function elementsBetween(start: Node | null, end: Node | null, controls: HTMLElement): HTMLElement[] | null {
  const elements: HTMLElement[] = []

  for (let node = start?.nextSibling ?? null; node && node !== end; node = node.nextSibling) {
    if (node === controls || !(node instanceof HTMLElement) || node.classList.contains('admin-ui-outline')) continue
    if (node.contains(controls)) return null
    elements.push(node)
  }
  return elements
}

// The block is the element the tab sits in, unless the components around the
// tab render fragments: then it is the first such fragment's own elements
// (the edit link's content, or else the elements that come with it, such as a
// custom block's paragraphs), never the whole region they sit in.
function blockElementsOf(start: ComponentInternalInstance | null, controls: HTMLElement): HTMLElement[] {
  for (let node = start?.parent ?? null; node; node = node.parent) {
    const tree = node.subTree

    // A component whose root is an element holds the tab inside it.
    if (tree.type !== Fragment) {
      if (tree.el instanceof Element) break
      continue
    }
    const elements = elementsBetween(tree.el as Node | null, tree.anchor as Node | null, controls)

    if (!elements) break
    if (elements.length) return elements
  }
  return controls.parentElement ? [controls.parentElement] : []
}

onMounted(() => {
  const el = root.value?.$el

  if (el) {
    const elements = blockElementsOf(instance, el)

    if (elements.length) {
      block.value = { elements, controls: el }
      below.value = elements[0]!.hasAttribute('data-stir-edit-below')
      const unregister = registerEditBlock(block.value)
      const unanchor = [addAnchor(elements[0]!, first), addAnchor(elements.at(-1)!, last)]

      release = () => {
        unregister()
        unanchor.forEach(undo => undo())
      }
    }
  }
  hover.value = useEditHover()
})

onBeforeUnmount(() => release?.())

const isActive = computed(() =>
  Boolean(block.value) && hover.value?.active.value === block.value,
)

// The anchors the tab and outline follow; set before activation, so the tab
// fades out where it was.
const anchors = computed(() => block.value
  ? { '--stir-edit-first': first, '--stir-edit-last': last, 'position-anchor': first }
  : undefined)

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
        below && 'admin-ui-controls-below',
        props.containerClass,
      ]"
      data-admin-ui-controls
      size="xs"
      :style="anchors"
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
      v-if="isActive"
      aria-hidden="true"
      :class="['admin-ui-scope admin-ui-outline', hover?.editing.value && 'admin-ui-outline-editing']"
      :style="anchors"
    />
  </UTheme>
</template>
