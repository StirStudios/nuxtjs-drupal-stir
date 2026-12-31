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
  const selector = `[data-edit-action="${CSS.escape(editActionId(action))}"]`

  await nextTick()
  // A drawer or dialog may swap in its refreshed content a moment later, and
  // move focus itself as it does. Keep the tab focused until it has held for
  // a few frames, for up to about a second.
  let held = 0

  for (let frame = 0; frame < 60 && held < 5; frame += 1) {
    const button = document.querySelector<HTMLElement>(selector)

    if (button && document.activeElement !== button) {
      button.focus()
      held = 0
    }
    else if (button) {
      held += 1
    }
    await new Promise(resolve => requestAnimationFrame(resolve))
  }
}
