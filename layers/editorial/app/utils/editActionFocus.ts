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
  await nextTick()
  document
    .querySelector<HTMLElement>(`[data-edit-action="${CSS.escape(editActionId(action))}"]`)
    ?.focus()
}
