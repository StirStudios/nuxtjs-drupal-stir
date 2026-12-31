import { computed, effectScope, shallowRef, watch, type ShallowRef } from 'vue'
import { useEventListener, useResizeObserver } from '@vueuse/core'

const EDITABLE = '[data-stir-editable]'
const CONTROLS = '[data-admin-ui-controls]'
// Panels a tab opens (quick settings, menus) render outside the block, in
// their own layer; working in one must not count as leaving the block.
const PANELS = '[data-reka-popper-content-wrapper], [role="dialog"], [role="listbox"], [role="menu"]'
// A short pause before showing avoids flicker as the mouse crosses the page;
// a longer one before hiding lets it travel from a block to its tab.
const SHOW_DELAY_MS = 120
const HIDE_DELAY_MS = 300

/**
 * An editable block: the elements its tab outlines, and the tab. Usually one
 * element, the one the tab sits in; a component without an element of its own
 * (a fragment) is the elements it renders, so no wrapper is added.
 */
export type EditBlock = {
  elements: HTMLElement[]
  controls: HTMLElement
}

type EditHover = {
  /** The innermost editable block under the mouse or holding focus. */
  active: ShallowRef<EditBlock | null>
  /** Whether text inside the active block is being edited. */
  editing: ShallowRef<boolean>
  /** The active block's box on screen, kept current while it moves. */
  rect: ShallowRef<DOMRect | null>
}

let state: EditHover | undefined

// Each block's elements carry its id in `data-stir-editable`. An element can
// hold its own tab and also belong to a block around it, so it may list two.
const blocks = new Map<string, EditBlock>()
let lastId = 0

const idsOf = (element: HTMLElement) => (element.dataset.stirEditable ?? '').split(' ').filter(Boolean)

/** Marks a block's elements as editable; returns a function that unmarks them. */
export function registerEditBlock(block: EditBlock): () => void {
  const id = String(++lastId)

  blocks.set(id, block)
  for (const element of block.elements) element.dataset.stirEditable = [...idsOf(element), id].join(' ')

  return () => {
    blocks.delete(id)
    for (const element of block.elements) {
      const rest = idsOf(element).filter(other => other !== id)

      if (rest.length) element.dataset.stirEditable = rest.join(' ')
      else delete element.dataset.stirEditable
    }
  }
}

function ownerOf(target: EventTarget | null): EditBlock | null {
  const element = target instanceof Element ? target.closest<HTMLElement>(EDITABLE) : null

  if (!element) return null
  const owners = idsOf(element).map(id => blocks.get(id)).filter(block => block !== undefined)

  // The element's own tab, the one inside it, wins over a block around it.
  return owners.find(block => element.contains(block.controls)) ?? owners[0] ?? null
}

const holdsIn = (container: Element, block: EditBlock) => block.elements.some(element => container.contains(element))
const holds = (block: EditBlock | null, node: Node) => Boolean(block?.elements.some(element => element.contains(node)))

// The box around every element of the block.
function boxOf(block: EditBlock | null): DOMRect | null {
  let top = Infinity
  let left = Infinity
  let right = -Infinity
  let bottom = -Infinity

  for (const element of block?.elements ?? []) {
    const rect = element.getBoundingClientRect()

    top = Math.min(top, rect.top)
    left = Math.min(left, rect.left)
    right = Math.max(right, rect.right)
    bottom = Math.max(bottom, rect.bottom)
  }

  return top === Infinity ? null : new DOMRect(left, top, right - left, bottom - top)
}

// Inside a panel, unless the panel holds editable blocks of its own (a
// drawer showing a page): those are edited like any other.
function inPanel(target: Element): boolean {
  const panel = target.closest(PANELS)
  const owner = ownerOf(target)

  return Boolean(panel) && !(owner && holdsIn(panel!, owner))
}

function keepsActive(target: EventTarget | null, active: EditBlock | null) {
  if (!(target instanceof Element)) return false
  if (target.closest(CONTROLS) || inPanel(target)) return true

  return Boolean(active?.controls.querySelector('[aria-expanded="true"]'))
}

function create(): EditHover {
  const active = shallowRef<EditBlock | null>(null)
  const editing = shallowRef(false)
  let timer: ReturnType<typeof setTimeout> | undefined

  const setActive = (owner: EditBlock | null) => {
    clearTimeout(timer)
    if (owner === active.value) return
    timer = setTimeout(() => {
      active.value = owner
    }, owner ? SHOW_DELAY_MS : HIDE_DELAY_MS)
  }

  const refreshEditing = () => {
    const focused = document.activeElement

    editing.value = focused instanceof HTMLElement
      && focused.isContentEditable
      && holds(active.value, focused)
  }

  // One listener pair for the whole page, however many blocks are editable.
  useEventListener(document, 'pointerover', (event: PointerEvent) => {
    if (keepsActive(event.target, active.value)) {
      clearTimeout(timer)
      return
    }
    setActive(ownerOf(event.target))
  }, { passive: true })
  useEventListener(document, 'focusin', (event: FocusEvent) => {
    if (event.target instanceof Element && inPanel(event.target)) {
      clearTimeout(timer)
      return
    }
    const controls = event.target instanceof Element ? event.target.closest(CONTROLS) : null
    const owner = controls
      ? [...blocks.values()].find(block => block.controls === controls) ?? null
      : ownerOf(event.target)

    clearTimeout(timer)
    active.value = owner
    // A tab focused right after a refresh may belong to the same block, so
    // measure again rather than wait for the block to change.
    measure()
    refreshEditing()
  })
  useEventListener(document, 'focusout', () => queueMicrotask(refreshEditing))

  const rect = shallowRef<DOMRect | null>(null)
  let frame = 0
  const measure = () => {
    if (!active.value && !rect.value) return
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => {
      rect.value = boxOf(active.value)
    })
  }

  watch(active, measure)
  useResizeObserver(computed(() => active.value?.elements ?? []), measure)
  useEventListener(window, 'scroll', measure, { capture: true, passive: true })
  useEventListener(window, 'resize', measure, { passive: true })

  return { active, editing, rect }
}

/**
 * Tracks which editable block the editor is pointing at or working in, so
 * its outline and tab float above the page instead of inside the block.
 */
export function useEditHover(): EditHover {
  state ??= effectScope(true).run(create)!

  return state
}
