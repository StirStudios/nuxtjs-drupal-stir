import { focusWhenReady } from './editActionFocus'

// More than a save and its refresh take, so the controls never stay blocked.
const MAX_HOLD_MS = 15_000
const CONTROLS = '[data-admin-ui-controls]'
const named = (attribute: string, element: Element) =>
  `[${attribute}="${CSS.escape(element.getAttribute(attribute) ?? '')}"]`

/**
 * A selector that finds the edit control a click meant, also after a page
 * refresh has drawn it anew. Null for a click on anything else.
 */
export function editClickSelector(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null

  const action = target.closest('[data-edit-action]')

  if (action) return named('data-edit-action', action)

  const button = target.closest(`${CONTROLS} button`)
  const text = target.closest('[data-stir-edit]')

  if (button) {
    const field = button.closest('[data-field-edit]')

    if (button.closest(CONTROLS)?.parentElement === text && text) {
      return `${named('data-stir-edit', text)} > ${CONTROLS} ${named('aria-label', button)}`
    }

    return field ? `${named('data-field-edit', field)} ${CONTROLS} button` : null
  }
  // Text that opens its editor on a click; its links still work as links.
  if (text?.classList.contains('admin-ui-click-edit') && !target.closest('a, button, input, select, textarea, label, summary')) {
    return `${named('data-stir-edit', text)} > ${CONTROLS} button`
  }

  return null
}

/**
 * Holds clicks on other edit controls while a save runs: the refresh after it
 * redraws the page, which would close what the click opened. Returns a
 * function that stops holding and, unless told not to, repeats the last one.
 */
export function holdEditClicks(): (repeat?: boolean) => Promise<void> {
  let held: string | null = null

  const hold = (event: MouseEvent) => {
    const selector = editClickSelector(event.target)

    if (!selector) return
    event.preventDefault()
    event.stopImmediatePropagation()
    held = selector
  }

  const stop = () => document.removeEventListener('click', hold, { capture: true })
  const timer = setTimeout(stop, MAX_HOLD_MS)

  document.addEventListener('click', hold, { capture: true })

  return async (repeat = true) => {
    clearTimeout(timer)
    stop()
    if (!held || !repeat) return
    await focusWhenReady(held)
    document.querySelector<HTMLElement>(held)?.click()
  }
}
