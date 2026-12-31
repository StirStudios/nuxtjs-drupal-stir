import { effectScope, shallowRef, watch, type ShallowRef } from 'vue'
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

type EditHover = {
  /** The innermost editable block under the mouse or holding focus. */
  active: ShallowRef<HTMLElement | null>
  /** Whether text inside the active block is being edited. */
  editing: ShallowRef<boolean>
  /** The active block's box on screen, kept current while it moves. */
  rect: ShallowRef<DOMRect | null>
}

let state: EditHover | undefined

function ownerOf(target: EventTarget | null): HTMLElement | null {
  return target instanceof Element ? target.closest<HTMLElement>(EDITABLE) : null
}

// Inside a panel, unless the panel holds editable blocks of its own (a
// drawer showing a page): those are edited like any other.
function inPanel(target: Element): boolean {
  const panel = target.closest(PANELS)
  const owner = ownerOf(target)

  return Boolean(panel) && !(owner && panel!.contains(owner))
}

function keepsActive(target: EventTarget | null, active: HTMLElement | null) {
  if (!(target instanceof Element)) return false
  if (target.closest(CONTROLS) || inPanel(target)) return true

  return Boolean(active?.querySelector(`:scope > ${CONTROLS} [aria-expanded="true"]`))
}

function create(): EditHover {
  const active = shallowRef<HTMLElement | null>(null)
  const editing = shallowRef(false)
  let timer: ReturnType<typeof setTimeout> | undefined

  const setActive = (owner: HTMLElement | null) => {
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
      && Boolean(active.value?.contains(focused))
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
    const owner = event.target instanceof Element && event.target.closest(CONTROLS)
      ? ownerOf(event.target.closest(CONTROLS)?.parentElement ?? null)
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
      rect.value = active.value?.getBoundingClientRect() ?? null
    })
  }

  watch(active, measure)
  useResizeObserver(active, measure)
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
