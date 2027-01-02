import { nextTick } from 'vue'
import type { EditAction } from '#stir/types'

/** A stable name for an action's tab button, kept across page refreshes. */
export function editActionId(action: EditAction): string {
  const media = action.mediaEdit

  return [action.key, action.paragraphId ?? '', media ? `${media.entityType}/${media.entityId}/${media.fieldName}` : '']
    .join(':')
}

/**
 * Focuses an action's tab button again after a save. The page refresh that
 * follows a save renders the tab anew, so the button that opened the panel is
 * gone and focus would fall to the page.
 */
export async function focusEditAction(action: EditAction): Promise<void> {
  await focusWhenReady(`[data-edit-action="${CSS.escape(editActionId(action))}"]`)
}

/**
 * Focuses the first element matching `selector` once it is in place. A drawer
 * or dialog may swap in its refreshed content a moment later, and move focus
 * itself as it does, so the element is kept focused until it has held for a
 * few frames, for up to about a second. The page stays where it is: the editor
 * was just working there, and a new tab is not in its final place yet.
 */
export async function focusWhenReady(selector: string): Promise<void> {
  await nextTick()
  // Focusing measures the page. Blocks redrawn by the refresh, such as a
  // carousel, take their height within this frame; measured sooner, the
  // browser scrolls by the difference.
  await new Promise(resolve => requestAnimationFrame(resolve))
  let held = 0

  for (let frame = 0; frame < 60 && held < 5; frame += 1) {
    const element = document.querySelector<HTMLElement>(selector)

    if (element && document.activeElement !== element) {
      element.focus({ preventScroll: true })
      held = 0
    }
    else if (element) {
      held += 1
    }
    await new Promise(resolve => requestAnimationFrame(resolve))
  }
}
